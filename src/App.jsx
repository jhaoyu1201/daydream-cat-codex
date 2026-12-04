import { useEffect, useMemo, useState } from 'react'
import { SORTS } from './meta.js'
import Card from './components/Card.jsx'
import Detail from './components/Detail.jsx'
import FilterBar from './components/FilterBar.jsx'

const DATA_URL = './codex/data.json'

function uniq(list, key, nameKey) {
  const m = new Map()
  list.forEach((s) => s[key] && m.set(s[key], s[nameKey]))
  return [...m.entries()].map(([id, name]) => ({ id, name }))
}

export default function App() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState({ rarity: [], element: [], race: [], role: [] })
  const [sort, setSort] = useState('rarity')
  const [shiny, setShiny] = useState(false)
  const [open, setOpen] = useState(null)

  useEffect(() => {
    if (window.__CODEX_DATA__) {
      setData(window.__CODEX_DATA__)
      return
    }
    fetch(DATA_URL)
      .then((r) => {
        if (!r.ok) throw new Error(r.status)
        return r.json()
      })
      .then(setData)
      .catch(() => setError(true))
  }, [])

  const byId = useMemo(() => new Map((data?.species ?? []).map((s) => [s.id, s])), [data])

  const options = useMemo(() => {
    if (!data) return null
    const sp = data.species
    return {
      rarity: data.rarities.map((r) => ({ id: r.tier, name: r.name, color: r.color })),
      element: uniq(sp, 'element', 'elementName'),
      race: uniq(sp, 'race', 'raceName'),
      role: uniq(sp, 'role', 'roleName'),
    }
  }, [data])

  const list = useMemo(() => {
    if (!data) return []
    const q = query.trim().toLowerCase()
    const out = data.species.filter((s) => {
      if (q && !`${s.name} ${s.nameEn} ${s.id}`.toLowerCase().includes(q)) return false
      for (const [k, vals] of Object.entries(filters)) {
        if (vals.length && !vals.includes(s[k])) return false
      }
      return true
    })
    const cmp = {
      rarity: (a, b) => b.rarity - a.rarity || a.name.localeCompare(b.name, 'zh-Hant'),
      hp: (a, b) => b.stats.hp - a.stats.hp,
      atk: (a, b) => b.stats.atk - a.stats.atk,
      name: (a, b) => a.name.localeCompare(b.name, 'zh-Hant'),
    }[sort]
    return out.sort(cmp)
  }, [data, query, filters, sort])

  const toggle = (group, id) =>
    setFilters((f) => ({
      ...f,
      [group]: f[group].includes(id) ? f[group].filter((x) => x !== id) : [...f[group], id],
    }))

  if (error) {
    return (
      <div className="empty-state">
        <h1>找不到圖鑑資料</h1>
        <p>
          請先在專案資料夾執行 <code>npm run extract</code>，從你電腦裡的遊戲檔產生 <code>public/codex</code>。
        </p>
      </div>
    )
  }

  return (
    <div className="app">
      <div className="bg-orbs" aria-hidden />
      <header className="hero">
        <div className="hero-text">
          <span className="eyebrow">DREAMSPIRIT · CODEX</span>
          <h1>
            夢靈<span className="grad">圖鑑</span>
          </h1>
          <p className="sub">
            {data ? `${data.species.length} 種夢靈` : '載入中…'}
            {data && list.length !== data.species.length && <> · 顯示 {list.length} 種</>}
          </p>
        </div>
        <div className="hero-tools">
          <div className="search">
            <svg viewBox="0 0 24 24" aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜尋名稱 / English / ID"
            />
          </div>
          <div className="seg">
            <button className={!shiny ? 'on' : ''} onClick={() => setShiny(false)}>
              一般
            </button>
            <button className={shiny ? 'on shiny' : ''} onClick={() => setShiny(true)}>
              ✦ 閃光
            </button>
          </div>
          <select value={sort} onChange={(e) => setSort(e.target.value)} className="sort">
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                排序：{s.label}
              </option>
            ))}
          </select>
        </div>
      </header>

      {options && (
        <FilterBar
          options={options}
          filters={filters}
          toggle={toggle}
          clear={() => setFilters({ rarity: [], element: [], race: [], role: [] })}
        />
      )}

      <main className="grid">
        {list.map((s) => (
          <Card key={s.id} s={s} shiny={shiny} onOpen={() => setOpen(s.id)} />
        ))}
        {data && !list.length && <p className="none">沒有符合條件的夢靈</p>}
      </main>

      <footer className="foot">
        非官方玩家自製圖鑑・遊戲內容與美術素材版權歸原權利人所有
      </footer>

      {open && byId.get(open) && (
        <Detail
          s={byId.get(open)}
          rarities={data.rarities}
          byId={byId}
          shiny={shiny}
          onClose={() => setOpen(null)}
          onJump={setOpen}
        />
      )}
    </div>
  )
}
