import { formatPrice } from '../../lib/format.js'

/**
 * How close the order is to free delivery. Both the amount still needed and
 * the bar's fill (0 to 1) come from the quote; the UI only draws them.
 * Renders nothing when free delivery does not apply (takeaway, dine-in, or no threshold).
 */
export function FreeDeliveryProgress({ quote }) {
  if (quote.free_delivery_progress === null) return null
  const reached = Number(quote.free_delivery_shortfall) === 0
  const text = reached
    ? 'Delivery is free on this order.'
    : `Add ${formatPrice(quote.free_delivery_shortfall)} more for free delivery.`

  return (
    <div>
      <p className="text-small text-ink">{text}</p>
      <div
        role="progressbar"
        aria-label="Progress towards free delivery"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(Number(quote.free_delivery_progress) * 100)}
        aria-valuetext={text}
        className="mt-3 h-1 overflow-hidden rounded-pill bg-surface-3"
      >
        <div
          className={`h-full origin-left transition-transform duration-(--duration-ui) ease-state ${reached ? 'bg-signal' : 'bg-ink'}`}
          style={{ transform: `scaleX(${quote.free_delivery_progress})` }}
        />
      </div>
    </div>
  )
}
