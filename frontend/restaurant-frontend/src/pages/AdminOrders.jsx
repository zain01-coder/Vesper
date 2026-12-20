import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { api } from '../api/client.js'
import { AdminDialog } from '../components/admin/AdminDialog.jsx'
import { PageHeader } from '../components/admin/PageHeader.jsx'
import { StatusTag } from '../components/admin/StatusTag.jsx'
import { Button } from '../components/ui/Button.jsx'
import { formatDateTime } from '../lib/format.js'

const statuses = ['placed', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'completed', 'cancelled']
const types = ['delivery', 'takeaway', 'dine_in']
const payments = ['cash_on_delivery']
const STATUS_TONES = { placed: 'signal', cancelled: 'danger', completed: 'muted', delivered: 'muted' }
const humanize = (value) => value.replaceAll('_', ' ')
const sentence = (value) => { const text = humanize(value); return text.charAt(0).toUpperCase() + text.slice(1) }
const COLUMNS = 'xl:grid-cols-[4.5rem_minmax(10rem,1.2fr)_minmax(8rem,1.3fr)_minmax(6rem,0.8fr)_minmax(8rem,0.9fr)_minmax(8rem,1fr)_minmax(7rem,0.8fr)]'
const FILTER_KEYS = ['search', 'status', 'order_type', 'payment_method', 'date_from', 'date_to', 'min_total', 'max_total', 'ordering']

function Cell({ label, children, className = '' }) {
  return <span role="cell" className={`min-w-0 ${className}`}><span className="label block text-ink-faint xl:hidden">{label}</span>{children}</span>
}

export default function AdminOrders() {
  const [params, setParams] = useSearchParams()
  const [page, setPage] = useState(null)
  const [loadedFor, setLoadedFor] = useState('')
  const [selected, setSelected] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [reason, setReason] = useState('')
  const queryKey = params.toString()

  useEffect(() => {
    let live = true
    api.get('/orders/admin/', { params: Object.fromEntries(params) })
      .then((data) => { if (live) { setPage(data); setLoadedFor(queryKey); setError('') } })
      .catch((cause) => { if (live) setError(cause.message) })
    return () => { live = false }
  }, [params, queryKey])

  const visiblePage = loadedFor === queryKey ? page : null
  const update = (key, value) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    next.delete('page')
    setParams(next)
  }
  const open = async (id) => {
    try { setSelected(await api.get(`/orders/admin/${id}/`)); setError('') }
    catch (cause) { setError(cause.message) }
  }
  const advance = async (nextStatus, cancellationReason = '') => {
    setSaving(true)
    setError('')
    try {
      await api.post(`/orders/${selected.id}/status/`, {
        status: nextStatus,
        from_status: selected.status,
        ...(nextStatus === 'cancelled' ? { reason: cancellationReason } : {}),
      })
      await open(selected.id)
      setCancelOpen(false)
      setReason('')
    } catch (cause) { setError(cause.message) }
    finally { setSaving(false) }
  }

  const pageNumber = Number(params.get('page') || 1)
  const hasFilters = FILTER_KEYS.some((key) => params.get(key))

  return <section aria-labelledby="orders-title">
    <PageHeader id="orders-title" title="Orders" description="Every order, newest first. Select an order number to see its items, history and next steps.">
      {hasFilters && <Button variant="ghost" size="sm" onClick={() => setParams(new URLSearchParams())}>Clear filters</Button>}
    </PageHeader>
    <fieldset className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-5">
      <legend className="sr-only">Filter orders</legend>
      <label className="operator-field col-span-2 lg:col-span-1 xl:col-span-2">Search<input type="search" placeholder="Order number, customer or phone" value={params.get('search') ?? ''} onChange={(event) => update('search', event.target.value)} className="operator-control" /></label>
      <label className="operator-field">Status<select value={params.get('status') ?? ''} onChange={(event) => update('status', event.target.value)} className="operator-control"><option value="">All statuses</option>{statuses.map((value) => <option key={value} value={value}>{sentence(value)}</option>)}</select></label>
      <label className="operator-field">Order type<select value={params.get('order_type') ?? ''} onChange={(event) => update('order_type', event.target.value)} className="operator-control"><option value="">All order types</option>{types.map((value) => <option key={value} value={value}>{sentence(value)}</option>)}</select></label>
      <label className="operator-field">Payment<select value={params.get('payment_method') ?? ''} onChange={(event) => update('payment_method', event.target.value)} className="operator-control"><option value="">All payment methods</option>{payments.map((value) => <option key={value} value={value}>{sentence(value)}</option>)}</select></label>
      <label className="operator-field">From date<input type="date" value={params.get('date_from') ?? ''} onChange={(event) => update('date_from', event.target.value)} className="operator-control tabular-nums" /></label>
      <label className="operator-field">To date<input type="date" value={params.get('date_to') ?? ''} onChange={(event) => update('date_to', event.target.value)} className="operator-control tabular-nums" /></label>
      <label className="operator-field">Min total (PKR)<input type="number" inputMode="decimal" min="0" step="0.01" value={params.get('min_total') ?? ''} onChange={(event) => update('min_total', event.target.value)} className="operator-control tabular-nums" /></label>
      <label className="operator-field">Max total (PKR)<input type="number" inputMode="decimal" min="0" step="0.01" value={params.get('max_total') ?? ''} onChange={(event) => update('max_total', event.target.value)} className="operator-control tabular-nums" /></label>
      <label className="operator-field">Sort by<select value={params.get('ordering') ?? '-created_at'} onChange={(event) => update('ordering', event.target.value)} className="operator-control"><option value="-created_at">Newest first</option><option value="created_at">Oldest first</option><option value="total">Total, low to high</option><option value="-total">Total, high to low</option></select></label>
    </fieldset>
    {error && !selected && <p role="alert" className="operator-notice mt-6" data-tone="danger">{error}</p>}
    {!visiblePage && !error && <p role="status" className="py-12 text-small text-ink-muted">Loading orders…</p>}
    {visiblePage?.results.length === 0 && <p role="status" className="mt-8 border-y border-line py-8 text-small text-ink-muted">No orders match these filters.</p>}
    {visiblePage?.results.length > 0 && <>
      <div role="table" aria-label="Orders" className="mt-8 border-y border-line-strong text-small">
        <div role="rowgroup" className="hidden border-b border-line-strong xl:block"><div role="row" className={`grid gap-x-4 px-3 py-3 ${COLUMNS}`}>{['Order', 'Placed', 'Customer', 'Type', 'Status', 'Payment', 'Total'].map((name) => <span key={name} role="columnheader" className={`label text-ink-muted ${name === 'Total' ? 'text-right' : ''}`}>{name}</span>)}</div></div>
        <div role="rowgroup" className="divide-y divide-line">
          {visiblePage.results.map((order) => <div role="row" key={order.id} className={`grid grid-cols-2 items-center gap-x-4 gap-y-3 px-3 py-3 transition-colors duration-(--duration-micro) ease-state hover:bg-surface-1 md:grid-cols-4 ${COLUMNS}`}>
            <span role="rowheader" className="col-span-2 md:col-span-4 xl:col-span-1"><button type="button" aria-label={`Open order ${order.id}`} onClick={() => open(order.id)} className="-ml-2 flex min-h-touch items-center rounded-control px-2 text-body font-semibold tabular-nums underline-offset-4 hover:underline">#{order.id}</button></span>
            <Cell label="Placed"><time dateTime={order.created_at} className="tabular-nums">{formatDateTime(order.created_at)}</time></Cell>
            <Cell label="Customer" className="break-words">{order.customer_name}</Cell>
            <Cell label="Type">{order.order_type_label}</Cell>
            <Cell label="Status"><StatusTag tone={STATUS_TONES[order.status]}>{order.status_label}</StatusTag></Cell>
            <Cell label="Payment" className="text-ink-muted">{order.payment_method_label}</Cell>
            <Cell label="Total" className="font-semibold tabular-nums xl:text-right">PKR {order.total}</Cell>
          </div>)}
        </div>
      </div>
      <nav aria-label="Order pages" className="mt-5 flex items-center justify-between gap-4">
        <Button variant="ghost" size="sm" disabled={!visiblePage.previous} onClick={() => update('page', String(Math.max(1, pageNumber - 1)))}>Previous</Button>
        <span aria-current="page" className="text-small text-ink-muted tabular-nums">Page {pageNumber}</span>
        <Button variant="ghost" size="sm" disabled={!visiblePage.next} onClick={() => update('page', String(pageNumber + 1))}>Next</Button>
      </nav>
    </>}
    {selected && <AdminDialog open size="wide" onClose={() => { setSelected(null); setCancelOpen(false) }} title={`Order #${selected.id}`} labelledBy="order-detail-title">
      <div className="flex flex-wrap items-center gap-3"><StatusTag tone={STATUS_TONES[selected.status]}>{humanize(selected.status)}</StatusTag><span className="text-small text-ink-muted">{sentence(selected.payment_method)} · {humanize(selected.payment_status)}</span></div>
      {error && !cancelOpen && <p role="alert" className="operator-notice mt-4" data-tone="danger">{error}</p>}
      <section aria-labelledby="order-customer-title" className="mt-6">
        <h3 id="order-customer-title" className="label text-micro text-ink-muted">Customer</h3>
        <p className="mt-2 text-small font-semibold">{selected.customer.name || selected.customer.username}</p>
        <p className="text-small text-ink-muted break-words">{[selected.customer.email, selected.customer.phone].filter(Boolean).join(' · ')}</p>
      </section>
      <section aria-labelledby="order-items-title" className="mt-6">
        <h3 id="order-items-title" className="label text-micro text-ink-muted">Items</h3>
        <ul className="mt-2 divide-y divide-line border-y border-line">{selected.items.map((item) => <li key={item.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] gap-3 py-3 text-small"><span className="font-semibold tabular-nums">{item.quantity} ×</span><span className="min-w-0 break-words">{item.name}{item.note && <span className="block text-ink-muted">Note: {item.note}</span>}</span><span className="tabular-nums">PKR {item.line_total}</span></li>)}</ul>
        <dl className="mt-3 ml-auto grid max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-small tabular-nums">
          <dt className="text-ink-muted">Subtotal</dt><dd className="text-right">PKR {selected.subtotal}</dd>
          <dt className="text-ink-muted">Delivery</dt><dd className="text-right">PKR {selected.delivery_fee}</dd>
          <dt className="text-ink-muted">Tax</dt><dd className="text-right">PKR {selected.tax}</dd>
          <dt className="mt-1 border-t border-line pt-2 font-semibold">Total</dt><dd className="mt-1 border-t border-line pt-2 text-right font-semibold">PKR {selected.total}</dd>
        </dl>
      </section>
      {selected.legal_next_statuses.length > 0 && <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">{selected.legal_next_statuses.map((status) => status === 'cancelled'
        ? <Button key={status} variant="danger" size="sm" disabled={saving} onClick={() => setCancelOpen(true)}>Cancel order</Button>
        : <Button key={status} size="sm" disabled={saving} onClick={() => advance(status)}>{saving ? 'Saving…' : `Mark ${humanize(status)}`}</Button>)}</div>}
      <section aria-labelledby="order-history-title" className="mt-6">
        <h3 id="order-history-title" className="label text-micro text-ink-muted">Status history</h3>
        <ol className="mt-2 divide-y divide-line border-y border-line">{selected.events.map((event, index) => <li key={`${event.to_status}-${index}`} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2 text-small"><span>{sentence(event.from_status || 'created')} → {humanize(event.to_status)}</span><span className="text-ink-muted tabular-nums">{event.changed_by?.username || 'system'} · {formatDateTime(event.created_at)}</span></li>)}</ol>
      </section>
    </AdminDialog>}
    {cancelOpen && selected && <AdminDialog open onClose={() => setCancelOpen(false)} title={`Cancel order #${selected.id}`} labelledBy="cancel-order-title">
      <form onSubmit={(event) => { event.preventDefault(); advance('cancelled', reason.trim()) }} className="grid gap-5">
        {error && <p role="alert" className="operator-notice" data-tone="danger">{error}</p>}
        <label className="operator-field">Reason<textarea autoFocus required maxLength={200} rows="3" value={reason} onChange={(event) => setReason(event.target.value)} className="operator-control" /><span className="operator-hint">Required. Up to 200 characters.</span></label>
        <div className="flex flex-wrap gap-3 border-t border-line pt-5"><Button type="submit" variant="danger" disabled={saving || !reason.trim()}>{saving ? 'Cancelling…' : 'Confirm cancellation'}</Button><Button variant="ghost" onClick={() => setCancelOpen(false)}>Keep order</Button></div>
      </form>
    </AdminDialog>}
  </section>
}
