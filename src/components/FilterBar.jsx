import { ELEMENT_COLORS } from '../meta.js'

const GROUPS = [
  { key: 'rarity', label: '稀有度' },
  { key: 'element', label: '屬性' },
  { key: 'race', label: '種族' },
  { key: 'role', label: '職業' },
]

export default function FilterBar({ options, filters, toggle, clear }) {
  const active = Object.values(filters).some((v) => v.length)
  return (
    <section className="filters">
      {GROUPS.map((g) => (
        <div className="frow" key={g.key}>
          <span className="flabel">{g.label}</span>
          <div className="chips">
            {options[g.key].map((o) => {
              const color = o.color || ELEMENT_COLORS[o.id] || 'var(--accent)'
              const on = filters[g.key].includes(o.id)
              return (
                <button
                  key={o.id}
                  className={`chip ${on ? 'on' : ''}`}
                  style={{ '--c': color }}
                  onClick={() => toggle(g.key, o.id)}
                >
                  {g.key === 'rarity' && <b>T{o.id}</b>}
                  {o.name}
                </button>
              )
            })}
          </div>
        </div>
      ))}
      {active && (
        <button className="clear" onClick={clear}>
          清除篩選
        </button>
      )}
    </section>
  )
}
