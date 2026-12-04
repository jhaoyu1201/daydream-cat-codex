import { useEffect, useState } from 'react'
import { ELEMENT_COLORS, SLOT_ORDER } from '../meta.js'

const STAT_ROWS = [
  { key: 'hp', label: '基礎生命', max: 150 },
  { key: 'atk', label: '基礎攻擊', max: 25 },
  { key: 'hpPerLevel', label: '生命成長 / 級', max: 8 },
  { key: 'atkPerLevel', label: '攻擊成長 / 級', max: 1.2 },
  { key: 'attackInterval', label: '攻擊間隔（秒）', max: 2.5 },
  { key: 'attackRange', label: '攻擊距離', max: 6 },
  { key: 'moveSpeed', label: '移動速度', max: 5 },
]

export default function Detail({ s, rarities, byId, shiny: shinyDefault, onClose, onJump }) {
  const [shiny, setShiny] = useState(shinyDefault && !!s.shiny)
  const [level, setLevel] = useState(1)
  const [tier, setTier] = useState(s.rarity)

  useEffect(() => {
    setShiny(shinyDefault && !!s.shiny)
    setTier(s.rarity)
  }, [s.id])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.classList.add('modal-open')
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.classList.remove('modal-open')
    }
  }, [onClose])

  const mult = rarities.find((r) => r.tier === tier)?.statMult ?? 1
  const hp = (s.stats.hp + s.stats.hpPerLevel * (level - 1)) * mult
  const atk = (s.stats.atk + s.stats.atkPerLevel * (level - 1)) * mult
  const evo = s.evolvesTo && byId.get(s.evolvesTo)
  const from = [...byId.values()].filter((x) => x.evolvesTo === s.id)
  const skills = [
    ...s.skills,
    ...s.passives.map((p) => ({ ...p, slot: '被動', passive: true })),
  ].sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot))
  const maxTier = Math.min(13, s.rarity + 3)
  const tiers = rarities.filter((r) => r.tier >= s.rarity && r.tier <= Math.min(13, s.rarity + 3 + (shiny ? 2 : 0)))

  return (
    <div className="overlay" onClick={onClose}>
      <article
        className="detail"
        style={{ '--r': s.rarityColor, '--e': ELEMENT_COLORS[s.element] || '#fff' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="x" onClick={onClose} aria-label="關閉">
          ✕
        </button>

        <div className="d-left">
          <div className={`stage ${shiny ? 'is-shiny' : ''}`}>
            <img src={`./codex/${shiny && s.shiny ? s.shiny : s.img}`} alt={s.name} className="sprite big" />
          </div>
          {s.shiny && (
            <div className="seg small">
              <button className={!shiny ? 'on' : ''} onClick={() => setShiny(false)}>
                一般
              </button>
              <button className={shiny ? 'on shiny' : ''} onClick={() => setShiny(true)}>
                ✦ 閃光
              </button>
            </div>
          )}
          <div className="tags">
            <span className="tag r">
              T{s.rarity} {s.rarityName}
            </span>
            <span className="tag e">{s.elementName}</span>
            <span className="tag">{s.raceName}</span>
            <span className="tag">{s.roleName}</span>
            <span className="tag">{s.attackType === 'melee' ? '近戰' : '遠程'}</span>
          </div>
          {(evo || from.length > 0) && (
            <div className="evo">
              {from.map((f) => (
                <button key={f.id} onClick={() => onJump(f.id)}>
                  ← 由 {f.name} 進化
                </button>
              ))}
              {evo && <button onClick={() => onJump(evo.id)}>進化為 {evo.name} →</button>}
            </div>
          )}
        </div>

        <div className="d-right">
          <header>
            <span className="eyebrow">{s.id}</span>
            <h2>{s.name}</h2>
            <p className="en">{s.nameEn}</p>
          </header>

          <section>
            <h4>數值</h4>
            <div className="bars">
              {STAT_ROWS.map((r) => {
                const v = s.stats[r.key]
                return (
                  <div className="bar" key={r.key}>
                    <span>{r.label}</span>
                    <div className="track">
                      <i style={{ width: `${Math.min(100, (v / r.max) * 100)}%` }} />
                    </div>
                    <b>{v}</b>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="calc">
            <h4>試算</h4>
            <div className="calc-row">
              <label>
                等級 <b>{level}</b>
                <input type="range" min="1" max="150" value={level} onChange={(e) => setLevel(+e.target.value)} />
              </label>
              <label>
                稀有度
                <select value={tier} onChange={(e) => setTier(+e.target.value)}>
                  {tiers.map((r) => (
                    <option key={r.tier} value={r.tier}>
                      T{r.tier} {r.name}（×{r.statMult}）
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="calc-out">
              <div>
                <span>生命</span>
                <b>{Math.round(hp).toLocaleString()}</b>
              </div>
              <div>
                <span>攻擊</span>
                <b>{atk.toFixed(1)}</b>
              </div>
            </div>
            <p className="hint">（基礎 + 成長 × 等級）× 稀有度倍率；未含裝備、詞綴、天賦與性格。</p>
          </section>

          <section>
            <h4>技能</h4>
            <ul className="skills">
              {skills.map((k) => {
                const t = k.unlockTier
                const state =
                  t == null ? null : t <= s.rarity ? 'born' : t <= maxTier ? 'reach' : t <= maxTier + 2 ? 'shiny' : 'never'
                const hint = {
                  born: '獲得即解鎖',
                  reach: '升階可解鎖',
                  shiny: '僅閃光個體升階可解鎖',
                  never: '此物種升不到',
                }[state]
                return (
                  <li
                    key={k.slot + k.id}
                    className={`${k.passive ? 'passive' : ''} ${state === 'never' ? 'locked' : ''}`}
                    style={k.passive ? undefined : { '--sk': ELEMENT_COLORS[k.element] || 'var(--accent)' }}
                  >
                    <div className="sk-head">
                      <span className="slot">{k.slot}</span>
                      <b>{k.name}</b>
                      {t != null && (
                        <span className={`unlock ${state}`} title={hint}>
                          T{t} 解鎖 · {hint}
                        </span>
                      )}
                      {k.cooldown != null && <span className="cd">CD {k.cooldown}s</span>}
                    </div>
                    <p>{k.desc}</p>
                  </li>
                )
              })}
            </ul>
          </section>
        </div>
      </article>
    </div>
  )
}
