import { useCallback } from 'react'
import { Link, useSearchParams } from 'react-router'

import { fetchOrders } from '../api/orders.js'
import { Button } from '../components/ui/Button.jsx'
import { Container } from '../components/ui/Container.jsx'
import { QueryError } from '../components/ui/QueryError.jsx'
import { Surface } from '../components/ui/Surface.jsx'
import { ORDERS_COPY } from '../content/placeholderCopy.js'
import { useQuery } from '../hooks/useQuery.js'
import { formatDateTime, formatPrice } from '../lib/format.js'

const SKELETON_ROWS = 4

function OrdersSkeleton() {
  return (
    <div role="status" className="border-t border-line">
      <span className="sr-only">Loading your orders</span>
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <div key={index} className="border-b border-line py-5">
          <div className="flex gap-4">
            <div className="skeleton h-6 w-2/5" />
            <div className="skeleton ml-auto h-6 w-20" />
          </div>
          <div className="skeleton mt-3 h-4 w-3/5" />
        </div>
      ))}
    </div>
  )
}

function OrderRow({ order }) {
  return (
    <li className="border-b border-line">
      <Link
        to={`/orders/${order.id}`}
        className="group grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 py-5 transition-colors duration-(--duration-micro) ease-state hover:bg-surface-1 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_auto] md:items-baseline md:px-3"
      >
        <span className="text-item font-semibold text-ink">
          <time dateTime={order.created_at}>{formatDateTime(order.created_at)}</time>
        </span>
        <span className="text-right text-item text-ink tabular-nums md:order-last">
          {formatPrice(order.total)}
        </span>
        <span className="col-span-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-small text-ink-muted md:col-span-1">
          <span className="basis-full md:basis-auto">
            Order {order.id} &middot; {order.order_type_label} &middot; {order.item_count}{' '}
            {order.item_count === 1 ? 'dish' : 'dishes'}
          </span>
          <span className="font-semibold text-ink">{order.status_label}</span>
          {order.is_active && (
            <span className="label rounded-pill border border-signal px-2 py-0.5 text-signal">
              {ORDERS_COPY.active}
            </span>
          )}
        </span>
      </Link>
    </li>
  )
}

const PAGE_LINK =
  'inline-flex min-h-touch items-center justify-center rounded-control border border-line-strong px-5 text-small font-semibold text-ink ' +
  'transition-colors duration-(--duration-micro) ease-state hover:border-ink hover:bg-surface-2'
const PAGE_LINK_OFF =
  'inline-flex min-h-touch items-center justify-center rounded-control border border-line px-5 text-small font-semibold text-ink-faint'

function Pagination({ page, hasPrevious, hasNext }) {
  if (!hasPrevious && !hasNext) return null
  return (
    <nav aria-label="Order pages" className="mt-8 flex items-center gap-4">
      {hasPrevious ? (
        <Link to={page - 1 > 1 ? `/orders?page=${page - 1}` : '/orders'} rel="prev" className={PAGE_LINK}>
          Newer
        </Link>
      ) : (
        <span aria-disabled="true" className={PAGE_LINK_OFF}>
          Newer
        </span>
      )}
      <span aria-current="page" className="text-small text-ink-muted tabular-nums">
        Page {page}
      </span>
      {hasNext ? (
        <Link to={`/orders?page=${page + 1}`} rel="next" className={PAGE_LINK}>
          Older
        </Link>
      ) : (
        <span aria-disabled="true" className={PAGE_LINK_OFF}>
          Older
        </span>
      )}
    </nav>
  )
}

function OrdersPage({ page }) {
  const loader = useCallback((signal) => fetchOrders(page, signal), [page])
  const { status, data, error, retry } = useQuery(loader)

  if (status === 'loading') return <OrdersSkeleton />
  if (status === 'error') {
    // The server answers 404 for a page past the end of the list.
    if (error.status === 404 && page > 1) {
      return (
        <Surface className="max-w-xl p-6">
          <p className="text-item font-semibold text-ink">{ORDERS_COPY.pastPage}</p>
          <Button to="/orders" variant="ghost" className="mt-5">
            {ORDERS_COPY.firstPage}
          </Button>
        </Surface>
      )
    }
    return <QueryError title="Your orders could not be loaded." error={error} onRetry={retry} />
  }
  if (data.results.length === 0) {
    return (
      <Surface className="max-w-xl p-6">
        <p className="text-item font-semibold text-ink">{ORDERS_COPY.emptyTitle}</p>
        <p className="mt-1 text-small text-ink-muted">{ORDERS_COPY.emptyBody}</p>
        <Button to="/menu" className="mt-6">
          {ORDERS_COPY.emptyAction}
        </Button>
      </Surface>
    )
  }

  return (
    <div className="swap-in">
      <p className="text-small text-ink-muted tabular-nums">
        {data.count} {data.count === 1 ? 'order' : 'orders'}, newest first
      </p>
      <ul className="mt-4 border-t border-line">
        {data.results.map((order) => (
          <OrderRow key={order.id} order={order} />
        ))}
      </ul>
      <Pagination page={page} hasPrevious={Boolean(data.previous)} hasNext={Boolean(data.next)} />
    </div>
  )
}

/** The signed-in user's orders, one server page at a time. The page number lives in the URL. */
export default function Orders() {
  const [params] = useSearchParams()
  const requested = Number.parseInt(params.get('page') ?? '1', 10)
  const page = Number.isInteger(requested) && requested > 0 ? requested : 1

  return (
    <Container className="swap-in min-h-svh pt-nav pb-section">
      <h1 className="pt-12 pb-8 font-display text-heading text-ink md:pt-20">{ORDERS_COPY.heading}</h1>
      <div className="max-w-4xl">
        <OrdersPage key={page} page={page} />
      </div>
    </Container>
  )
}
