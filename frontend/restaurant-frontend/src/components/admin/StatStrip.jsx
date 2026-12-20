/** A row of key figures divided by hairlines. `items` is [[label, value], ...]. */
export function StatStrip({ items, label, className = '' }) {
  return (
    <dl className={`stat-strip ${className}`} aria-label={label} style={{ '--stat-columns': items.length }}>
      {items.map(([name, value]) => (
        <div key={name} className="stat-strip-item">
          <dt>{name}</dt>
          <dd><strong className="tabular-nums">{value}</strong></dd>
        </div>
      ))}
    </dl>
  )
}
