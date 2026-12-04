import { ELEMENT_COLORS } from '../meta.js'

export default function Card({ s, shiny, onOpen }) {
  const src = `./codex/${shiny && s.shiny ? s.shiny : s.img}`
  return (
    <button
      className={`card ${shiny && s.shiny ? 'is-shiny' : ''}`}
      style={{ '--r': s.rarityColor, '--e': ELEMENT_COLORS[s.element] || '#fff' }}
      onClick={onOpen}
    >
      <div className="card-top">
        <span className="tier">T{s.rarity}</span>
        <span className="el" title={s.elementName}>
          {s.elementName}
        </span>
      </div>
      <div className="sprite-wrap">
        {s.img ? <img src={src} alt={s.name} loading="lazy" className="sprite" /> : <span className="noimg">?</span>}
      </div>
      <div className="card-body">
        <h3>{s.name}</h3>
        <p className="en">{s.nameEn}</p>
        <div className="mini">
          <span>{s.roleName}</span>
          <span>{s.raceName}</span>
        </div>
        <div className="mini-stats">
          <span>
            HP <b>{s.stats.hp}</b>
          </span>
          <span>
            ATK <b>{s.stats.atk}</b>
          </span>
        </div>
      </div>
    </button>
  )
}
