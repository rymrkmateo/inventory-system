import { useState } from 'react'

const picture = name => {
  const n = name.toLowerCase()
  const key = ['regulator', 'hose', 'valve', 'tank'].find(k => n.includes(k))
  return key && <img src={`/${key}.png`} alt="" />
}

export default function Dashboard({ products, categories, tx, txCount, me, go }) {
  const [days, setDays] = useState(30)
  const low = products.filter(p => p.quantity <= p.reorder_level)
  const total = products.reduce((n, p) => n + p.quantity, 0)

  // total stock at the end of each day = current total minus later movements
  const points = Array.from({ length: days }, (_, i) => {
    const end = new Date()
    end.setDate(end.getDate() - (days - 1 - i))
    end.setHours(23, 59, 59, 999)
    const later = tx.filter(t => new Date(t.created_at) > end)
    return { date: end, value: total - later.reduce((n, t) => n + (t.type === 'in' ? t.quantity : -t.quantity), 0) }
  })
  const max = Math.max(10, ...points.map(p => p.value))
  const xy = points.map((p, i) => [40 + (i / (days - 1)) * 550, 170 - (p.value / max) * 155])
  const curve = xy.map(([x, y], i) => {
    if (!i) return `M${x},${y}`
    const [px, py] = xy[i - 1], mid = (px + x) / 2
    return `C${mid},${py} ${mid},${y} ${x},${y}`
  }).join(' ')
  const step = Math.ceil((days - 1) / 6)
  const short = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

  const Title = ({ text, to }) => <div className="title"><h3>{text}</h3><button className="plain" onClick={() => go(to)}>View all →</button></div>

  return (
    <>
      <section className="stats">
        {[['Total Products', products.length, 'orange', '▣', 'Products'], ['Total Categories', categories.length, 'blue', '▦', 'Products'],
          ['Stock Transactions', txCount, 'green', '⇄', 'Reports'], ['Low Stock Items', low.length, 'red', '!', 'Reports']].map(([label, value, color, icon, to]) => (
          <div className={'card stat ' + color} key={label} onClick={() => go(to)}><i>{icon}</i><div>{label}<strong>{value}</strong></div><em>View →</em></div>
        ))}
      </section>
      <section className="grid">
        <div className="card">
          <div className="title"><h3>Inventory Overview</h3>
            <select value={days} onChange={e => setDays(Number(e.target.value))}><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select></div>
          <small>Total units in stock (peak {max === 10 ? 'under 10' : max})</small>
          <svg viewBox="0 0 600 195" width="100%">
            <defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#f26a00" stopOpacity=".4" /><stop offset="1" stopColor="#f26a00" stopOpacity="0" /></linearGradient></defs>
            {[0, 0.25, 0.5, 0.75, 1].map(f => <g key={f}><line x1="40" x2="590" y1={170 - f * 155} y2={170 - f * 155} stroke="#e8eaf0" /><text x="30" y={174 - f * 155} textAnchor="end">{Math.round(f * max)}</text></g>)}
            <path d={`${curve} L590,170 L40,170Z`} fill="url(#fill)" />
            <path d={curve} fill="none" stroke="#f26a00" strokeWidth="2.5" />
            {xy.map(([x, y], i) => i % step === 0 && <g key={i}><circle cx={x} cy={y} r="4.5" fill="#f26a00" /><text x={x} y="190" textAnchor="middle">{short(points[i].date)}</text></g>)}
          </svg>
        </div>
        <div className="card">
          <Title text="🕘 Recent Transactions" to="Reports" />
          {tx.slice(0, 5).map(t => (
            <article key={t.id}>
              <span className={'tag ' + t.type}>Stock {t.type === 'in' ? 'In' : 'Out'}</span>
              <div><b>{t.products?.name}</b><small>{new Date(t.created_at).toLocaleString()}</small></div>
              <strong>{t.type === 'in' ? '+' : '−'}{t.quantity}</strong>
            </article>
          ))}
          {!tx.length && <p>No transactions yet.</p>}
        </div>
        <div className="card">
          <Title text="★ Highest Stock" to="Products" />
          <div className="top">
            {[...products].sort((a, b) => b.quantity - a.quantity).slice(0, 4).map(p => (
              <div key={p.id}>{picture(p.name)}<span>{p.name}</span><b>{p.quantity} {p.unit}</b></div>
            ))}
          </div>
        </div>
        <div className="card">
          <Title text="🔔 Low Stock Alerts" to="Reports" />
          {low.slice(0, 4).map(p => (
            <article key={p.id}>{picture(p.name)}<div>{p.name}</div><strong className="low">{p.quantity} {p.unit}</strong><span className="tag out">≤ {p.reorder_level}</span></article>
          ))}
          {!low.length && <p>All products are well stocked.</p>}
        </div>
      </section>
    </>
  )
}