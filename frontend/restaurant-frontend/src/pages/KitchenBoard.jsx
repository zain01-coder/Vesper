import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client.js'

const LANES = [
  { title: 'New', empty: 'No new orders', statuses: ['placed', 'confirmed'], next: { placed: 'confirmed', confirmed: 'preparing' } },
  { title: 'Preparing', empty: 'Nothing in preparation', statuses: ['preparing'], next: { preparing: 'ready' } },
  { title: 'Ready', empty: 'Nothing ready', statuses: ['ready'], next: {} },
]
const minutes = (value) => `${value} min`

export default function KitchenBoard() {
  const [orders, setOrders] = useState([])
  const [targetMinutes, setTargetMinutes] = useState(30)
  const [error, setError] = useState('')
  const [updated, setUpdated] = useState(null)
  const [pending, setPending] = useState([])
  const [arrivals, setArrivals] = useState({})
  const [actedOn, setActedOn] = useState([])
  const refresh = useCallback(async () => {
    try {
      const data = await api.get('/orders/kitchen/')
      const next = data.results ?? data
      const now = Date.now()
      setArrivals((old) => Object.fromEntries(next.map((order) => [order.order_number, old[order.order_number] ?? now])))
      setOrders(next)
      setTargetMinutes(data.target_prep_minutes ?? 30)
      setUpdated(now)
      setError('')
    } catch {
      setError('Connection lost. The last loaded orders are still shown.')
    }
  }, [])
  useEffect(() => {
    let timer
    const start = () => { if (!document.hidden) { refresh(); timer = window.setInterval(refresh, 5000) } }
    const stop = () => { window.clearInterval(timer); timer = undefined }
    const visibility = () => { stop(); start() }
    start()
    document.addEventListener('visibilitychange', visibility)
    return () => { stop(); document.removeEventListener('visibilitychange', visibility) }
  }, [refresh])
  const act = async (order, status) => {
    setPending((ids) => [...ids, order.order_number])
    try {
      await api.post(`/orders/${order.order_number}/status/`, { status, from_status: order.status })
      setActedOn((ids) => ids.includes(order.order_number) ? ids : [...ids, order.order_number])
      await refresh()
    } catch (cause) { setError(cause.message || 'Could not update order.') }
    finally { setPending((ids) => ids.filter((id) => id !== order.order_number)) }
  }

  const now = updated ?? 0
  const elapsed = (order) => Math.max(0, Math.floor((now - new Date(order.placed_at).getTime()) / 60000))
  const activeCount = orders.length
  const waiting = orders
  const oldestWaiting = waiting.length ? Math.max(...waiting.map(elapsed)) : 0
  const lateCount = orders.filter((order) => order.is_late).length

  return <section className="operator-page" aria-labelledby="kitchen-title">
    <header className="operator-page-header">
      <div><h1 id="kitchen-title" className="operator-page-title">Kitchen board</h1></div>
      <p className="operator-page-meta tabular-nums" aria-live="polite"><span>Last updated: {updated ? new Date(updated).toLocaleTimeString() : 'Loading'}</span><span>{error ? 'Connection: offline' : updated ? 'Connection: live' : 'Connection: connecting'}</span></p>
    </header>
    {error && <p role="alert" className="my-4 border border-line-strong p-3 text-small">{error}</p>}
    <div className="kitchen-summary mt-5" aria-label="Kitchen summary">
      {[['Active orders', activeCount], ['Oldest waiting', minutes(oldestWaiting)], ['Late orders', lateCount], ['Target preparation', minutes(targetMinutes)]].map(([label, value]) => <div key={label} className="kitchen-summary-item"><span>{label}</span><strong className="tabular-nums">{value}</strong></div>)}
    </div>
    <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-3">{LANES.map((lane) => {
      const laneOrders = orders.filter((order) => lane.statuses.includes(order.status))
      return <section key={lane.title} aria-label={`${lane.title} orders`} className="kitchen-lane">
        <h2 className="operator-section-title">{lane.title} <span className="tabular-nums text-ink-muted">{laneOrders.length}</span></h2>
        {laneOrders.length === 0 ? <p className="kitchen-empty">{lane.empty}</p> : <div className="grid content-start gap-3">{laneOrders.map((order) => {
          const next = lane.next[order.status]
          const age = elapsed(order)
          const isNew = !actedOn.includes(order.order_number) && updated !== null && updated - (arrivals[order.order_number] ?? updated) < 30000
          return <article key={order.order_number} className="kitchen-ticket">
            <div className="flex min-w-0 items-start justify-between gap-2"><h3 className="operator-section-title min-w-0 break-words">Order #{order.order_number}</h3><div className="flex shrink-0 gap-2 text-small font-semibold">{isNew && <span>NEW</span>}{order.is_late && <span>LATE</span>}</div></div>
            <p className="mt-1 text-small text-ink-muted tabular-nums">{age} min | {order.order_type.replaceAll('_', ' ')}</p>
            <ul className="mt-3 grid gap-2 border-t border-line pt-3">{order.items.map((item, index) => <li key={`${item.name}-${index}`} className="min-w-0 break-words text-body"><span className="font-semibold tabular-nums">{item.quantity} x</span> {item.name}{item.note && <p className="pl-7 text-small text-ink-muted break-words">Note: {item.note}</p>}</li>)}</ul>
            {next && <button type="button" disabled={pending.includes(order.order_number)} onClick={() => act(order, next)} className="mt-4 min-h-touch w-full bg-signal px-3 font-semibold text-signal-ink disabled:opacity-60">{pending.includes(order.order_number) ? 'Updating...' : `Move to ${next.replaceAll('_', ' ')}`}</button>}
          </article>
        })}</div>}
      </section>
    })}</div>
  </section>
}
