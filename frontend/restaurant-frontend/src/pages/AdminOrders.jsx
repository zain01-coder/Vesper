import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { api } from '../api/client.js'

const statuses = ['placed', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'completed', 'cancelled']
const types = ['delivery', 'takeaway', 'dine_in']
const payments = ['cash_on_delivery']
const inputClass = 'min-h-touch border border-line bg-surface-1 px-3 text-small text-ink'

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

  return <section>
    <h1>Orders</h1>
    <div className="my-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <input aria-label="Search orders by number, customer or phone" placeholder="Order, customer, phone" value={params.get('search') ?? ''} onChange={(event) => update('search', event.target.value)} className={inputClass} />
      <select aria-label="Filter by status" value={params.get('status') ?? ''} onChange={(event) => update('status', event.target.value)} className={inputClass}><option value="">All statuses</option>{statuses.map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}</select>
      <select aria-label="Filter by order type" value={params.get('order_type') ?? ''} onChange={(event) => update('order_type', event.target.value)} className={inputClass}><option value="">All order types</option>{types.map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}</select>
      <select aria-label="Filter by payment method" value={params.get('payment_method') ?? ''} onChange={(event) => update('payment_method', event.target.value)} className={inputClass}><option value="">All payment methods</option>{payments.map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}</select>
      <label className="grid gap-1 text-small text-ink-muted">From date<input aria-label="From date" type="date" value={params.get('date_from') ?? ''} onChange={(event) => update('date_from', event.target.value)} className={inputClass} /></label>
      <label className="grid gap-1 text-small text-ink-muted">To date<input aria-label="To date" type="date" value={params.get('date_to') ?? ''} onChange={(event) => update('date_to', event.target.value)} className={inputClass} /></label>
      <label className="grid gap-1 text-small text-ink-muted">Minimum total<input aria-label="Minimum total" type="number" min="0" step="0.01" value={params.get('min_total') ?? ''} onChange={(event) => update('min_total', event.target.value)} className={inputClass} /></label>
      <label className="grid gap-1 text-small text-ink-muted">Maximum total<input aria-label="Maximum total" type="number" min="0" step="0.01" value={params.get('max_total') ?? ''} onChange={(event) => update('max_total', event.target.value)} className={inputClass} /></label>
      <select aria-label="Order results by" value={params.get('ordering') ?? '-created_at'} onChange={(event) => update('ordering', event.target.value)} className={inputClass}><option value="-created_at">Newest first</option><option value="created_at">Oldest first</option><option value="total">Total ascending</option><option value="-total">Total descending</option></select>
    </div>
    {error && <p role="alert" className="my-3 border-l-2 border-danger pl-3">{error}</p>}
    {!visiblePage && !error && <p role="status">Loading orders…</p>}
    {visiblePage?.results.length === 0 && <p>No orders match these filters.</p>}
    {visiblePage?.results.length > 0 && <>
      <div role="table" aria-label="Orders" className="border-y border-line">
        <div role="rowgroup" className="hidden border-b border-line bg-surface-1 xl:block"><div role="row" className="grid grid-cols-7 gap-x-4 px-3 py-3 text-small text-ink-muted"><span role="columnheader">Order</span><span role="columnheader">Time</span><span role="columnheader">Customer</span><span role="columnheader">Type</span><span role="columnheader">Status</span><span role="columnheader">Payment</span><span role="columnheader">Total</span></div></div>
        <div role="rowgroup" className="divide-y divide-line">
          {visiblePage.results.map((order) => <div role="row" key={order.id} className="grid grid-cols-2 gap-x-4 gap-y-2 px-3 py-4 md:grid-cols-4 xl:grid-cols-7">
            <button role="rowheader" aria-label={`Open order ${order.id}`} onClick={() => open(order.id)} className="text-left underline-offset-2 hover:underline">#{order.id}</button>
            <span role="cell"><span className="text-ink-faint xl:hidden">Time · </span><time dateTime={order.created_at}>{new Date(order.created_at).toLocaleString()}</time></span>
            <span role="cell"><span className="text-ink-faint xl:hidden">Customer · </span>{order.customer_name}</span>
            <span role="cell"><span className="text-ink-faint xl:hidden">Type · </span>{order.order_type_label}</span>
            <span role="cell"><span className="text-ink-faint xl:hidden">Status · </span>{order.status_label}</span>
            <span role="cell"><span className="text-ink-faint xl:hidden">Payment · </span>{order.payment_method_label}</span>
            <span role="cell" className="tabular-nums"><span className="text-ink-faint xl:hidden">Total · </span>PKR {order.total}</span>
          </div>)}
        </div>
      </div>
      <nav aria-label="Order pages" className="mt-4 flex items-center gap-4">
        {visiblePage.previous && <button className="min-h-touch underline" onClick={() => update('page', String(Math.max(1, Number(params.get('page') || 1) - 1)))}>Previous</button>}
        <span aria-current="page">Page {params.get('page') || 1}</span>
        {visiblePage.next && <button className="min-h-touch underline" onClick={() => update('page', String(Number(params.get('page') || 1) + 1))}>Next</button>}
      </nav>
    </>}
    {selected && <section role="dialog" aria-modal="true" aria-label={`Order ${selected.id} details`} className="fixed inset-4 z-50 overflow-auto border border-line bg-base p-5 md:inset-12">
      <button onClick={() => setSelected(null)} className="min-h-touch underline">Close</button>
      <h2 className="mt-3 text-title">Order #{selected.id} · {selected.status}</h2>
      <p>{selected.customer.name || selected.customer.username} · {selected.customer.email} · {selected.customer.phone}</p>
      <ul className="my-5 divide-y divide-line">{selected.items.map((item) => <li key={item.id} className="py-2">{item.quantity} × {item.name} — PKR {item.line_total}{item.note && ` · ${item.note}`}</li>)}</ul>
      <p>Subtotal PKR {selected.subtotal} · Delivery PKR {selected.delivery_fee} · Tax PKR {selected.tax} · Total PKR {selected.total}</p>
      <p className="mt-2">Payment: {selected.payment_method.replaceAll('_', ' ')} · {selected.payment_status.replaceAll('_', ' ')}</p>
      <div className="mt-4 flex flex-wrap gap-2">{selected.legal_next_statuses.map((status) => status === 'cancelled'
        ? <button key={status} disabled={saving} onClick={() => setCancelOpen(true)} className="min-h-touch border border-line px-3">Cancel order</button>
        : <button key={status} disabled={saving} onClick={() => advance(status)} className="min-h-touch border border-line px-3">Mark {status.replaceAll('_', ' ')}</button>)}</div>
      <h3 className="mt-5 font-semibold">Status history</h3>
      <ol className="mt-2 space-y-2">{selected.events.map((event, index) => <li key={`${event.to_status}-${index}`}>{event.from_status || 'created'} → {event.to_status} · {event.changed_by?.username || 'system'} · {new Date(event.created_at).toLocaleString()}</li>)}</ol>
    </section>}
    {cancelOpen && <div role="dialog" aria-modal="true" aria-labelledby="cancel-order-title" className="fixed inset-0 z-[60] grid place-items-center bg-dialog-backdrop p-4">
      <form onSubmit={(event) => { event.preventDefault(); advance('cancelled', reason.trim()) }} className="w-full max-w-lg border border-line bg-base p-6">
        <h2 id="cancel-order-title" className="text-title">Cancel order #{selected.id}</h2>
        <label className="mt-4 grid gap-2 text-small">Reason (required, up to 200 characters)<textarea autoFocus required maxLength={200} value={reason} onChange={(event) => setReason(event.target.value)} className="min-h-28 border border-line bg-surface-1 p-3" /></label>
        <div className="mt-5 flex justify-end gap-3"><button type="button" className="min-h-touch underline" onClick={() => setCancelOpen(false)}>Keep order</button><button disabled={saving || !reason.trim()} className="min-h-touch bg-signal px-4 font-semibold text-signal-ink">{saving ? 'Cancelling…' : 'Confirm cancellation'}</button></div>
      </form>
    </div>}
  </section>
}
