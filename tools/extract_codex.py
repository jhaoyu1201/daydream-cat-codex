# -*- coding: utf-8 -*-
"""從「你自己安裝的」白日夢貓遊戲檔抽出圖鑑資料到 public/codex/（此資料夾不進 Git）。

用法：
    python tools/extract_codex.py [遊戲 pck 路徑]

輸出：
    public/codex/data.json          物種、數值、技能（繁中）
    public/codex/img/<id>.png       待機第一格（一般）
    public/codex/img/<id>_shiny.png 待機第一格（閃光）
"""
import io
import json
import math
import os
import re
import struct
import sys

from PIL import Image, ImageChops

DEFAULT_PCK = r"D:\steam\steamapps\common\Daydream Cat DreamSpirits Idle Adventure\DaydreamCat.pck"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "codex")
LANG = "zh_Hant"


class Pck:
    def __init__(self, path):
        self.path = path
        self.files = {}
        with open(path, "rb") as f:
            _m, fmt, _a, _b, _c = struct.unpack("<4sIIII", f.read(20))
            f.read(4)
            self.base = struct.unpack("<Q", f.read(8))[0]
            dir_off = struct.unpack("<Q", f.read(8))[0] if fmt >= 3 else None
            f.read(64)
            if dir_off:
                f.seek(dir_off)
            for _ in range(struct.unpack("<I", f.read(4))[0]):
                ln = struct.unpack("<I", f.read(4))[0]
                p = f.read(ln).rstrip(b"\0").decode("utf-8", "replace")
                off, size = struct.unpack("<QQ", f.read(16))
                f.read(16 + (4 if fmt >= 2 else 0))
                self.files[p] = (off, size)
        self.fh = open(path, "rb")

    def read(self, p):
        off, size = self.files[p]
        self.fh.seek(self.base + off)
        return self.fh.read(size)

    def has(self, p):
        return p in self.files

    def json(self, p):
        return json.loads(self.read(p).decode("utf-8"))


def texture_image(pck, png_res_path):
    """assets/.../x.png → 讀 .import 取得 ctex 路徑 → 取出內嵌 WebP/PNG → PIL Image。"""
    imp = png_res_path + ".import"
    if not pck.has(imp):
        return None
    m = re.search(r'path="res://([^"]+)"', pck.read(imp).decode("utf-8", "replace"))
    if not m or not pck.has(m.group(1)):
        return None
    blob = pck.read(m.group(1))
    i = blob.find(b"RIFF")
    if i >= 0:
        size = struct.unpack("<I", blob[i + 4:i + 8])[0] + 8
        return Image.open(io.BytesIO(blob[i:i + size])).convert("RGBA")
    i = blob.find(b"\x89PNG")
    if i >= 0:
        return Image.open(io.BytesIO(blob[i:])).convert("RGBA")
    return None


def first_idle_frame(frames):
    for prefix in ("_idle_000", "_breathing_000"):
        for fr in frames:
            if fr["filename"].endswith(prefix + ".png"):
                return fr
    return frames[0] if frames else None


def full_frame(img, fr):
    """依 frames 資料還原成完整來源尺寸（含透明邊）的單格。"""
    x, y, w, h = (fr["frame"][k] for k in ("x", "y", "w", "h"))
    if fr.get("rotated"):
        piece = img.crop((x, y, x + h, y + w)).rotate(90, expand=True)
    else:
        piece = img.crop((x, y, x + w, y + h))
    sw, sh = fr["sourceSize"]["w"], fr["sourceSize"]["h"]
    canvas = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    canvas.paste(piece, (fr["spriteSourceSize"]["x"], fr["spriteSourceSize"]["y"]))
    return canvas


def trim(im):
    bbox = im.getbbox()
    return im.crop(bbox) if bbox else im


def match_strip_frame(strip, ref):
    """閃光圖是一整條等寬格子；挑剪影（alpha）跟一般版待機格最接近的那格。"""
    fw, fh = ref.size
    if strip.height != fh or strip.width % fw:
        return None
    ref_a = ref.getchannel("A").point(lambda v: 255 if v > 32 else 0)
    best, best_score = None, None
    for i in range(strip.width // fw):
        cand = strip.crop((i * fw, 0, (i + 1) * fw, fh))
        a = cand.getchannel("A").point(lambda v: 255 if v > 32 else 0)
        diff = sum(ImageChops.difference(a, ref_a).histogram()[255:])
        if best_score is None or diff < best_score:
            best, best_score = cand, diff
    return best


def main():
    pck = Pck(sys.argv[1] if len(sys.argv) > 1 else DEFAULT_PCK)
    ui = pck.json("i18n/ui.json")

    def t(key, default=None):
        v = ui.get(key)
        if isinstance(v, dict):
            return v.get(LANG) or v.get("en") or default
        return default

    rarities = pck.json("data/rarities.json")
    rarity_by_id = {r["id"]: r for r in rarities}
    beasts = pck.json("data/dreambeasts.json")
    skills = {s["id"]: s for s in pck.json("data/skills.json")}
    passives = {p["id"]: p for p in pck.json("data/passives.json")}

    def stat_name(s):
        return t("ui.stat." + s, s)

    def pct(v):
        return f"{v * 100:.1f}".rstrip("0").rstrip(".") + "%"

    def stats_text(d):
        return "、".join(f"{stat_name(k)} +{pct(v) if abs(v) < 5 else v}" for k, v in (d or {}).items())

    scale_noun = {None: "攻擊力", "attack": "攻擊力", "max_hp_pct": "最大生命", "armor": "護甲",
                  "damage_taken_acc": "累積承受傷害", "none": ""}

    def skill_text(s):
        desc = t(s.get("description_key", ""), "") or ""
        pm = float(s.get("power_multiplier", 0) or 0)
        noun = scale_noun.get(s.get("scale"), "")
        rep = {
            "power": f"{noun}{pct(pm)}" if noun else pct(pm),
            "hits": str(s.get("hits", 1)),
            "duration": f"{s.get('buff_duration', 0):g}",
            "stats": stats_text(s.get("buff_stats")),
            "shield": pct(s.get("self_shield", 0)) + "最大生命",
            "stun": f"{s.get('stun_duration', 0):g}",
            "hits_taken": str(s.get("every_n_hits_taken", "")),
            "summon_ratio": f"{pm * 100:g}",
            "summon_hp_ratio": f"{float(s.get('summon_hp_ratio', 0)) * 100:g}",
            "summon_limit": str(s.get("summon_limit", "")),
            "buff_stat": "、".join(stat_name(k) for k in (s.get("buff_stats") or {})),
        }
        desc = re.sub(r"\{([a-z_0-9]+)\}", lambda m: rep.get(m.group(1), "—"), desc)
        return {
            "id": s["id"],
            "name": t(s.get("display_name_key", ""), s["id"]),
            "desc": desc,
            "cooldown": s.get("cooldown"),
            "element": s.get("damage_type"),
            "trigger": s.get("trigger"),
        }

    def passive_text(p):
        desc = t(p.get("description_key", ""), "")
        if not desc:
            parts = []
            if p.get("stats"):
                parts.append(stats_text(p["stats"]))
            th = p.get("threshold")
            if th:
                metric = t("ui.passive.metric." + th.get("metric", ""), None) or stat_name(th.get("display_stat", ""))
                mn = th.get("min", 0)
                mn_txt = pct(mn) if mn < 5 else f"{mn:g}"
                parts.append(f"{metric}達到 {mn_txt} 時，額外 {stats_text(th.get('stats'))}")
            for k, label in (("damage_bonuses", "傷害"), ("resistance_bonuses", "抗性")):
                for kk, v in (p.get(k) or {}).items():
                    parts.append(f"{t('element.' + kk, kk)}{label} +{pct(v)}")
            desc = "；".join(x for x in parts if x)
        return {"id": p["id"], "name": t(p.get("display_name_key", ""), p["id"]), "desc": desc}

    # 技能位依「目前稀有度」解鎖：輸出技 / 被動 / 功能技 / 大招（遊戲設定 skill_slot_tiers）
    slot_tiers = [1, 4, 7, 10]
    for path in pck.files:
        if path.startswith("data/") and path.endswith(".json"):
            raw = pck.read(path)
            if b'"skill_slot_tiers"' in raw:
                slot_tiers = json.loads(raw.decode("utf-8")).get("skill_slot_tiers", slot_tiers)
                break
    slot_labels = [("skill_out", "輸出技", slot_tiers[0]), ("skill_function", "功能技", slot_tiers[2]),
                   ("skill_ultimate", "大招", slot_tiers[3])]
    os.makedirs(os.path.join(OUT, "img"), exist_ok=True)
    species, missing = [], []
    for b in beasts:
        if b.get("test_only"):
            continue
        sid = b["id"]
        sprite = b.get("sprite", "")
        folder, name = sprite.rsplit("/", 1) if "/" in sprite else ("DARK3_Char2", sprite)
        frames_path = f"assets/Art/{folder}/{name}.json"
        imgs = {}
        if pck.has(frames_path):
            fr = first_idle_frame(pck.json(frames_path).get("frames", []))
            sheet = texture_image(pck, f"assets/Art/{folder}/{name}.png")
            if sheet is not None and fr is not None:
                ref = full_frame(sheet, fr)
                bbox = ref.getbbox()
                trim(ref).save(os.path.join(OUT, "img", f"{sid}.png"), optimize=True)
                imgs["img"] = f"img/{sid}.png"
                strip = texture_image(pck, f"assets/Art/{folder}/ShinyVersion/{name}_shiny.png")
                if strip is not None:
                    # 閃光圖若跟一般版同樣是圖集就用同一組座標，否則是等寬格子條 → 用剪影比對
                    shiny = full_frame(strip, fr) if strip.size == sheet.size else match_strip_frame(strip, ref)
                    if shiny is not None and shiny.getbbox():
                        (shiny.crop(bbox) if bbox else shiny).save(
                            os.path.join(OUT, "img", f"{sid}_shiny.png"), optimize=True)
                        imgs["shiny"] = f"img/{sid}_shiny.png"
        if "img" not in imgs:
            missing.append(sid)

        skl = []
        for field, label, tier in slot_labels:
            if b.get(field) in skills:
                skl.append(dict(skill_text(skills[b[field]]), slot=label, unlockTier=tier))
        for sk in b.get("skill_ids") or []:
            if sk in skills:
                skl.append(dict(skill_text(skills[sk]), slot="技能"))
        pas = []
        if b.get("skill_passive") in passives:
            pas.append(dict(passive_text(passives[b["skill_passive"]]), unlockTier=slot_tiers[1]))
        for pid in b.get("passive_ids") or []:
            if pid in passives:
                pas.append(passive_text(passives[pid]))

        r = rarity_by_id.get(b.get("rarity"), {})
        species.append({
            "id": sid,
            "name": t(b.get("display_name_key", ""), sid),
            "nameEn": (ui.get(b.get("display_name_key", "")) or {}).get("en", sid),
            "rarity": r.get("tier", 1),
            "rarityName": t(r.get("name_key", ""), b.get("rarity")),
            "rarityColor": r.get("color", "#ccc"),
            "race": b.get("race"), "raceName": t("race." + str(b.get("race")), b.get("race")),
            "element": b.get("attack_damage_type"),
            "elementName": t("element." + str(b.get("attack_damage_type")), b.get("attack_damage_type")),
            "role": b.get("role"), "roleName": t("ui.role." + str(b.get("role")), b.get("role")),
            "attackType": b.get("attack_type"),
            "stats": {
                "hp": b.get("base_hp"), "atk": b.get("base_atk"),
                "hpPerLevel": b.get("hp_per_level"), "atkPerLevel": b.get("atk_per_level"),
                "attackRange": b.get("attack_range"), "attackInterval": b.get("attack_interval"),
                "moveSpeed": b.get("move_speed"),
            },
            "skills": skl,
            "passives": pas,
            "evolvesTo": b.get("evolves_to"),
            **imgs,
        })

    rar = [{"tier": r["tier"], "id": r["id"], "name": t(r["name_key"], r["id"]), "color": r["color"],
            "statMult": r.get("beast_stat_mult")} for r in sorted(rarities, key=lambda r: r["tier"])]
    payload = {"species": species, "rarities": rar}
    with open(os.path.join(OUT, "data.json"), "w", encoding="utf-8") as fp:
        json.dump(payload, fp, ensure_ascii=False)
    # 直接雙擊開 index.html（file://）時瀏覽器不准 fetch，改用一般 <script> 載入
    with open(os.path.join(OUT, "data.js"), "w", encoding="utf-8") as fp:
        fp.write("window.__CODEX_DATA__=")
        json.dump(payload, fp, ensure_ascii=False)
        fp.write(";")
    print(f"完成：{len(species)} 種，缺圖 {len(missing)} 種 {missing[:10]}")
    print(f"輸出到 {OUT}")


if __name__ == "__main__":
    main()
