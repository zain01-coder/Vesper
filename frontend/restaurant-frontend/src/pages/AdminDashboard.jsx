import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api/client.js'
import { PageHeader } from '../components/admin/PageHeader.jsx'
import { StatStrip } from '../components/admin/StatStrip.jsx'

const STATUS_LABELS = {
  placed: 'Placed', confirmed: 'Confirmed', preparing: 'Preparing', ready: 'Ready',
  out_for_delivery: 'Out for delivery', delivered: 'Delivered', completed: 'Completed', cancelled: 'Cancelled',
}

export default function AdminDashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const load = useCallback(async () => { try { setData(await api.get('/orders/dashboard/')); setError('') } catch (cause) { setError(cause.message) } }, [])
  useEffect(() => { let timer; const start = () => { if (!document.hidden) { load(); timer = window.setInterval(load, 30000) } }; const stop = () => window.clearInterval(timer); const change = () => { stop(); start() }; start(); document.addEventListener('visibilitychange', change); return () => { stop(); document.removeEventListener('visibilitychange', change) } }, [load])
  if (error && !data) return <><PageHeader title="Dashboard" /><p role="alert" className="operator-notice mt-6" data-tone="danger">{error}</p></>
  if (!data) return <><PageHeader title="Dashboard" /><p role="status" className="py-12 text-small text-ink-muted">Loading dashboard…</p></>
  const figures = [['Sales today', `PKR ${data.today_sales}`], ['Orders today', data.today_orders], ['Average order', `PKR ${data.average_order_value}`], ['Late active orders', data.late_active_orders]]
  const max = Math.max(1, ...data.last_7_days.map((day) => Number(day.sales)))
  return <section aria-labelledby="dashboard-title">
    <PageHeader id="dashboard-title" title="Dashboard" description={`Today · ${data.today} · refreshes every 30 seconds`} />
    {error && <p role="alert" className="operator-notice mt-6" data-tone="danger">{error} Showing the last loaded figures.</p>}
    <StatStrip label="Today" items={figures} className="mt-6" />
    <div className="mt-10 grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <section aria-labelledby="active-orders-title">
        <div className="operator-section-head"><h2 id="active-orders-title" className="operator-subhead">Active orders</h2><p>By status</p></div>
        <ul>{data.orders_by_status.map((row) => <li key={row.status}><Link className="flex min-h-touch items-center justify-between gap-6 border-b border-line px-1 text-small transition-colors duration-(--duration-micro) ease-state hover:bg-surface-1" to={`/admin/orders?status=${row.status}`}><span>{STATUS_LABELS[row.status] ?? row.status}</span><span className="flex items-center gap-3"><strong className="text-body tabular-nums">{row.count}</strong><span aria-hidden="true" className="text-ink-faint">View</span></span></Link></li>)}</ul>
      </section>
      <section aria-labelledby="sales-week-title">
        <div className="operator-section-head"><h2 id="sales-week-title" className="operator-subhead">Sales, last 7 days</h2><p className="tabular-nums">Same weekday last week: PKR {data.same_weekday_last_week.sales} · {data.same_weekday_last_week.orders} orders</p></div>
        <ul className="mt-4 grid gap-2">{data.last_7_days.map((day, index) => { const value = Number(day.sales); const isToday = index === data.last_7_days.length - 1; return <li key={day.date} className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-3 text-small"><time dateTime={day.date} className={isToday ? 'font-semibold' : 'text-ink-muted'}>{day.date.slice(5)}</time><span className="h-4 rounded-frame bg-surface-1"><span className={`block h-full rounded-frame ${isToday && value > 0 ? 'bg-signal' : 'bg-surface-3'}`} style={{ width: `${value > 0 ? Math.max(2, value / max * 100) : 0}%` }} /></span><span className="min-w-24 text-right tabular-nums">PKR {day.sales}</span></li> })}</ul>
      </section>
    </div>
    <section aria-labelledby="top-items-title" className="mt-10 max-w-2xl">
      <div className="operator-section-head"><h2 id="top-items-title" className="operator-subhead">Top items today</h2><p>Quantity sold</p></div>
      {data.top_items.length === 0 ? <p className="py-5 text-small text-ink-muted">No sales yet today.</p> : <ol>{data.top_items.map((item, index) => <li key={item.name} className="flex min-h-touch items-center justify-between gap-4 border-b border-line text-small"><span className="flex items-baseline gap-3"><span className="w-5 text-ink-faint tabular-nums">{index + 1}</span>{item.name}</span><strong className="tabular-nums">{item.quantity}</strong></li>)}</ol>}
    </section>
  </section>
}
