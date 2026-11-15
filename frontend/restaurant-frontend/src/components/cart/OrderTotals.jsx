import { formatPercent, formatPrice } from '../../lib/format.js'

function Row({ label, value, strong = false }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className={strong ? 'text-item font-semibold text-ink' : 'text-small text-ink-muted'}>{label}</dt>
      <dd className={`tabular-nums ${strong ? 'text-item font-semibold text-ink' : 'text-body text-ink'}`}>
        {value}
      </dd>
    </div>
  )
}

/**
 * Subtotal, delivery, tax and total, exactly as the server computed them
 * (a quote or a placed order). Nothing is added up here. While a newer quote
 * is loading the figures are dimmed rather than removed.
 */
export function OrderTotals({ totals, showDelivery, stale = false }) {
  return (
    <dl
      aria-busy={stale}
      className={`transition-opacity duration-(--duration-micro) ease-state ${stale ? 'opacity-50' : ''}`}
    >
      <Row label="Subtotal" value={formatPrice(totals.subtotal)} />
      {showDelivery && (
        <Row
          label="Delivery"
          value={Number(totals.delivery_fee) === 0 ? 'Free' : formatPrice(totals.delivery_fee)}
        />
      )}
      <Row label={`Tax (${formatPercent(totals.tax_rate)})`} value={formatPrice(totals.tax)} />
      <div className="mt-2 border-t border-line-strong pt-2">
        <Row strong label="Total" value={formatPrice(totals.total)} />
      </div>
    </dl>
  )
}
