import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api/client.js'

const STATUS_LABELS = {
  placed: 'Placed', confirmed: 'Confirmed', preparing: 'Preparing', ready: 'Ready',
  out_for_delivery: 'Out for delivery', delivered: 'Delivered', completed: 'Completed', cancelled: 'Cancelled',
}

export default function AdminDashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const load = useCallback(async () => { try { setData(await api.get('/orders/dashboard/')); setError('') } catch (cause) { setError(cause.message) } }, [])
  useEffect(() => { let timer; const start = () => { if (!document.hidden) { load(); timer = window.setInterval(load, 30000) } }; const stop = () => window.clearInterval(timer); const change = () => { stop(); start() }; start(); document.addEventListener('visibilitychange', change); return () => { stop(); document.removeEventListener('visibilitychange', change) } }, [load])
  if (error && !data) return <p role="alert">{error}</p>
  if (!data) return <p role="status">Loading dashboard...</p>
  const figures = [['Sales', `PKR ${data.today_sales}`], ['Orders', data.today_orders], ['Average order', `PKR ${data.average_order_value}`], ['Late active orders', data.late_active_orders]]
  const max = Math.max(1, ...data.last_7_days.map((day) => Number(day.sales)))
  return <section><h1>Dashboard</h1>{error && <p role="alert">{error} | showing last loaded data</p>}<p className="mt-2 text-small text-ink-muted">Today | {data.today}</p>
    <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">{figures.map(([label, value]) => <article key={label} className="border border-line bg-surface-1 p-4"><h2 className="text-small text-ink-muted">{label}</h2><p className="mt-2 text-title tabular-nums">{value}</p></article>)}</div>
    <section className="mt-8"><h2>Active orders</h2><ul className="mt-3 grid max-w-2xl gap-2">{data.orders_by_status.map((row) => <li key={row.status} className="border-b border-line py-2"><Link className="flex max-w-xl items-center justify-between gap-12 underline" to={`/admin/orders?status=${row.status}`}><span>{STATUS_LABELS[row.status] ?? row.status}</span><span className="tabular-nums">{row.count}</span></Link></li>)}</ul></section>
    <section className="mt-8"><h2>Sales | last 7 days</h2><ul className="mt-3 space-y-3">{data.last_7_days.map((day, index) => { const value = Number(day.sales); const isToday = index === data.last_7_days.length - 1; return <li key={day.date} className="grid grid-cols-[6rem_1fr_auto] items-center gap-3 text-small"><time>{day.date.slice(5)}</time><span className="h-5 bg-surface-2"><span className={`block h-full ${isToday && value > 0 ? 'bg-signal' : 'bg-surface-3'}`} style={{ width: `${value > 0 ? Math.max(2, value / max * 100) : 0}%` }} /></span><span className="tabular-nums">PKR {day.sales}</span></li> })}</ul><p className="mt-3 text-small">Same weekday last week: PKR {data.same_weekday_last_week.sales} | {data.same_weekday_last_week.orders} orders</p></section>
    <section className="mt-8"><h2>Top items today</h2>{data.top_items.length === 0 ? <p className="mt-2 text-small text-ink-muted">No sales today.</p> : <ol className="mt-3 divide-y divide-line">{data.top_items.map((item) => <li key={item.name} className="flex justify-between py-2"><span>{item.name}</span><span className="tabular-nums">{item.quantity}</span></li>)}</ol>}</section>
  </section>
}
