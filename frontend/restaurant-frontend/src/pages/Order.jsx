import { useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'

import { OrderTotals } from '../components/cart/OrderTotals.jsx'
import { OrderActions } from '../components/order/OrderActions.jsx'
import { OrderTimeline } from '../components/order/OrderTimeline.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Container } from '../components/ui/Container.jsx'
import { QueryError } from '../components/ui/QueryError.jsx'
import { Surface } from '../components/ui/Surface.jsx'
import { FOOTER_COPY, ORDER_COPY } from '../content/placeholderCopy.js'
import { useOrderTracking } from '../hooks/useOrderTracking.js'
import { formatDateTime, formatPrice } from '../lib/format.js'

const BACK_LINK =
  'inline-flex min-h-touch items-center text-small font-semibold text-ink-muted underline underline-offset-4 ' +
  'transition-colors duration-(--duration-micro) ease-state hover:text-ink'

function OrderSkeleton() {
  return (
    <div role="status" className="pt-12 md:pt-20">
      <span className="sr-only">Loading your order</span>
      <div className="skeleton h-12 w-3/5" />
      <div className="skeleton mt-6 h-5 w-2/5" />
      <div className="skeleton mt-10 h-48 w-full" />
    </div>
  )
}

/** Where the food is going: the address snapshot, or the restaurant for pickup and dine-in. */
function Destination({ order }) {
  if (order.address) {
    const { address } = order
    return (
      <>
        <dt className="mt-4 text-ink-muted">{ORDER_COPY.deliveryTitle}</dt>
        <dd className="mt-1 break-words text-ink">
          {address.label}: {address.line1}, {address.area}, {address.city}
          <span className="block text-ink-muted">{address.phone}</span>
          {address.delivery_notes && (
            <span className="block text-ink-muted">Rider note: {address.delivery_notes}</span>
          )}
        </dd>
      </>
    )
  }
  return (
    <>
      <dt className="mt-4 text-ink-muted">
        {order.order_type === 'dine_in' ? ORDER_COPY.dineInTitle : ORDER_COPY.collectTitle}
      </dt>
      <dd className="mt-1 text-ink">
        {FOOTER_COPY.address}
        <span className="block text-ink-muted">{FOOTER_COPY.hours}</span>
      </dd>
    </>
  )
}

function Tracking({ id, justPlaced }) {
  const { status, order, error, pollFailed, retry, refresh, replace } = useOrderTracking(id)
  const headingRef = useRef(null)

  // Announce a status change (not the first load) to screen readers.
  const [seenStatus, setSeenStatus] = useState(null)
  const [announcement, setAnnouncement] = useState('')
  if (order && order.status !== seenStatus) {
    if (seenStatus !== null) setAnnouncement(`Order status changed: ${order.status_label}.`)
    setSeenStatus(order.status)
  }

  if (status === 'loading') return <OrderSkeleton />
  if (status === 'error') {
    return (
      <div className="pt-12 md:pt-20">
        {error.status === 404 ? (
          <>
            <h1 className="font-display text-heading text-ink">{ORDER_COPY.notFound}</h1>
            <Button to="/orders" className="mt-8">
              {ORDER_COPY.allOrders}
            </Button>
          </>
        ) : (
          <QueryError title="This order could not be loaded." error={error} onRetry={retry} />
        )}
      </div>
    )
  }

  let liveNote = ORDER_COPY.finished
  if (order.is_active) liveNote = pollFailed ? ORDER_COPY.livePaused : ORDER_COPY.live

  return (
    <>
      {/* Always in the page, so assistive tech hears its text change. */}
      <p role="status" aria-live="polite" className="sr-only" data-testid="status-announcer">
        {announcement}
      </p>

      <header className="pt-10 pb-8 md:pt-16">
        <Link to="/orders" className={BACK_LINK}>
          {ORDER_COPY.allOrders}
        </Link>
        <p className="label mt-4 text-ink-muted">
          Order {order.id} &middot; {order.order_type_label}
        </p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          key={order.status}
          data-testid="order-status"
          className="swap-in mt-4 font-display text-heading text-ink outline-none"
        >
          {order.status_label}
        </h1>
        <p key={`line-${order.status}`} className="swap-in mt-3 max-w-prose text-lead text-ink-muted">
          {ORDER_COPY.statusLines[order.status]}
        </p>
        <p className="mt-3 text-small text-ink-faint">Placed {formatDateTime(order.created_at)}</p>
      </header>

      {justPlaced && order.status === 'placed' && (
        <Surface role="status" className="swap-in mb-10 max-w-2xl p-5">
          <p className="text-item font-semibold text-ink">{ORDER_COPY.placedTitle}</p>
          <p className="mt-1 text-small text-ink-muted">{ORDER_COPY.placedBody}</p>
        </Surface>
      )}

      <div className="grid gap-x-12 gap-y-12 lg:grid-cols-12">
        <div className="lg:col-[1/8]">
          <section aria-labelledby="order-progress">
            <h2 id="order-progress" className="label text-ink-muted">
              {ORDER_COPY.timelineHeading}
            </h2>
            <OrderTimeline steps={order.timeline} />
            <p
              className={`mt-6 text-small ${pollFailed && order.is_active ? 'text-danger' : 'text-ink-faint'}`}
              data-testid="live-note"
            >
              {liveNote}
            </p>
          </section>

          <section aria-labelledby="order-items" className="mt-12">
            <h2 id="order-items" className="font-display text-title text-ink">
              What you ordered
            </h2>
            <ul className="mt-4 border-t border-line">
              {order.items.map((item) => (
                <li key={item.id} className="border-b border-line py-4">
                  <div className="flex items-baseline gap-3">
                    <span className="w-8 shrink-0 text-small text-ink-muted tabular-nums">
                      {item.quantity} &times;
                    </span>
                    <span className="min-w-0 flex-1 text-item font-semibold text-ink">{item.name}</span>
                    <span className="text-item text-ink tabular-nums">{formatPrice(item.line_total)}</span>
                  </div>
                  <p className="mt-1 pl-11 text-small text-ink-muted tabular-nums">
                    {formatPrice(item.unit_price)} each
                  </p>
                  {item.note && <p className="mt-1 pl-11 text-small text-ink-muted">Note: {item.note}</p>}
                </li>
              ))}
            </ul>
            {order.notes && (
              <p className="mt-4 text-small text-ink-muted">
                <span className="font-semibold text-ink">Order notes:</span> {order.notes}
              </p>
            )}
          </section>
        </div>

        <aside aria-label="Order summary" className="lg:col-[8/13]">
          <Surface className="p-6 lg:sticky lg:top-28">
            <OrderTotals totals={order} showDelivery={order.order_type === 'delivery'} />
            <dl className="mt-5 border-t border-line pt-4 text-small">
              <dt className="text-ink-muted">Payment</dt>
              <dd className="mt-1 text-ink">
                {order.payment_method_label} &middot; {order.payment_status_label}
              </dd>
              <Destination order={order} />
            </dl>
            <OrderActions
              order={order}
              onStale={refresh}
              onCancelled={(cancelled) => {
                replace(cancelled)
                // The cancel button is gone; put focus on the new status.
                window.requestAnimationFrame(() => headingRef.current?.focus())
              }}
            />
          </Surface>
        </aside>
      </div>
    </>
  )
}

/**
 * Tracking for one order, as the server recorded it: live status and timeline,
 * snapshot items and totals, where it is going, and the help and cancel actions.
 */
export default function Order() {
  const { id } = useParams()
  const { state } = useLocation()

  return (
    <Container className="swap-in min-h-svh pt-nav pb-section">
      <Tracking key={id} id={id} justPlaced={Boolean(state?.justPlaced)} />
    </Container>
  )
}
