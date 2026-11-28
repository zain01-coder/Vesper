import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '../components/ui/Button.jsx'
import { Surface } from '../components/ui/Surface.jsx'
import { reports } from '../api/reports.js'

function karachiToday() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
  return `${parts.find((p) => p.type === 'year').value}-${parts.find((p) => p.type === 'month').value}-${parts.find((p) => p.type === 'day').value}`
}
function shiftDay(date, amount) {
  const [year, month, day] = date.split('-').map(Number)
  const shifted = new Date(Date.UTC(year, month - 1, day + amount))
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}-${String(shifted.getUTCDate()).padStart(2, '0')}`
}
function monthStart(date) { return `${date.slice(0, 7)}-01` }
function initialRange() { const end = karachiToday(); return { start: end, end } }

function Metric({ label, value }) {
  return <div className="border-l border-line-strong pl-4"><p className="label text-ink-muted">{label}</p><p className="mt-2 text-title font-semibold tabular-nums">{value}</p></div>
}
function ReportTable({ title, headers, rows, empty = 'No data in this period.' }) {
  return <section className="mt-8"><h2 className="border-b border-line-strong pb-3 font-display text-title">{title}</h2>{rows.length ? <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[32rem] border-collapse text-left text-small"><thead><tr>{headers.map((h) => <th key={h} scope="col" className="border-b border-line px-3 py-3 font-medium text-ink-muted">{h}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={`${title}-${i}`} className="border-b border-line"><th scope="row" className="px-3 py-3 font-medium">{row[0]}</th>{row.slice(1).map((cell, j) => <td key={j} className="px-3 py-3 tabular-nums">{cell}</td>)}</tr>)}</tbody></table></div> : <p className="py-5 text-small text-ink-muted">{empty}</p>}</section>
}

export default function AdminReports() {
  const [range, setRange] = useState(initialRange)
  const [preset, setPreset] = useState('today')
  const [data, setData] = useState(null)
  const [state, setState] = useState('loading')
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)
  const load = useCallback(async (signal) => {
    try {
      const [sales, quantity, revenue, breakdowns, cancellations, preparation] = await Promise.all([
        reports.sales(range, signal), reports.topItems(range, 'quantity', signal), reports.topItems(range, 'revenue', signal),
        reports.breakdowns(range, signal), reports.cancellations(range, signal), reports.preparation(range, signal),
      ])
      if (!signal.aborted) { setData({ sales: sales.results, quantity: quantity.results, revenue: revenue.results, breakdowns, cancellations, preparation }); setState('success') }
    } catch (e) { if (!signal.aborted) { setError(e.message); setState('error') } }
  }, [range])
  useEffect(() => { const controller = new AbortController(); Promise.resolve().then(() => load(controller.signal)); return () => controller.abort() }, [load])
  const totalRevenue = useMemo(() => data?.sales.reduce((sum, item) => sum + Number(item.revenue), 0) ?? 0, [data])
  const chartMax = Math.max(1, ...(data?.sales.map((item) => Number(item.revenue)) ?? []))
  function choosePreset(value) {
    setState('loading'); setError('')
    setPreset(value)
    if (value === 'custom') return
    const end = karachiToday()
    const start = value === 'today' ? end : value === 'month' ? monthStart(end) : shiftDay(end, value === '7' ? -6 : -29)
    setRange({ start, end })
  }
  async function exportCsv() {
    setExporting(true); setError('')
    try {
      const blob = await reports.exportOrders(range)
      const url = URL.createObjectURL(blob); const link = document.createElement('a')
      link.href = url; link.download = 'vesper-orders.csv'; link.click(); URL.revokeObjectURL(url)
    } catch (e) { setError(e.message) } finally { setExporting(false) }
  }
  return <>
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="label text-ink-muted">Admin / Reports</p><h1 className="mt-2 font-display text-heading">Reports</h1><p className="mt-2 text-small text-ink-muted">Sales and operations · Asia/Karachi</p></div><Button onClick={exportCsv} disabled={exporting}>{exporting ? 'Preparing CSV…' : 'Export CSV'}</Button></div>
    <Surface className="mt-7 p-4 sm:p-5"><div className="flex flex-wrap items-end gap-3"><label className="grid gap-1 text-small text-ink-muted">Date range<select value={preset} onChange={(e) => choosePreset(e.target.value)} className="min-h-touch border border-line-strong bg-base px-3 text-ink"><option value="today">Today</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="month">This month</option><option value="custom">Custom</option></select></label>{preset === 'custom' && <><label className="grid gap-1 text-small text-ink-muted">Start date<input type="date" value={range.start} max={range.end} onChange={(e) => { setState('loading'); setError(''); setRange((r) => ({ ...r, start: e.target.value })) }} className="min-h-touch border border-line-strong bg-base px-3 text-ink" /></label><label className="grid gap-1 text-small text-ink-muted">End date<input type="date" value={range.end} min={range.start} max={karachiToday()} onChange={(e) => { setState('loading'); setError(''); setRange((r) => ({ ...r, end: e.target.value })) }} className="min-h-touch border border-line-strong bg-base px-3 text-ink" /></label></>}</div></Surface>
    {error && <p role="alert" className="mt-5 border border-danger p-4 text-small">{error} <button onClick={() => { setState('loading'); setError(''); const controller = new AbortController(); load(controller.signal) }} className="ml-3 underline">Retry</button></p>}
    {state === 'loading' && <p role="status" className="py-12 text-ink-muted">Loading reports…</p>}
    {state === 'success' && <>
      <div className="mt-8 grid grid-cols-2 gap-y-6 md:grid-cols-4"><Metric label="Sales" value={`PKR ${totalRevenue.toLocaleString('en-PK', { minimumFractionDigits: 2 })}`} /><Metric label="Orders" value={data.sales.reduce((sum, row) => sum + row.orders, 0)} /><Metric label="Cancellation rate" value={`${(data.cancellations.rate * 100).toFixed(1)}%`} /><Metric label="Average prep" value={data.preparation.average_minutes == null ? '—' : `${data.preparation.average_minutes} min`} /></div>
      <section className="mt-9"><div className="flex flex-wrap items-end justify-between gap-2 border-b border-line-strong pb-3"><h2 className="font-display text-title">Sales over time</h2><p className="text-small tabular-nums text-ink-muted">PKR {totalRevenue.toLocaleString('en-PK', { minimumFractionDigits: 2 })} total</p></div>{data.sales.length ? <><div role="img" aria-label="Daily sales chart. Exact values are listed in the table below." className="mt-5 flex h-48 items-end gap-2 overflow-x-auto border-b border-line-strong px-2">{data.sales.map((item) => <div key={item.period} className="flex h-full min-w-10 flex-1 flex-col items-center justify-end gap-2"><div title={`${item.period}: PKR ${item.revenue}`} className="w-full max-w-12 bg-signal" style={{ height: `${Math.max(2, Number(item.revenue) / chartMax * 100)}%` }} /><span className="pb-2 text-[0.65rem] tabular-nums text-ink-faint">{item.period.slice(5)}</span></div>)}</div><div className="mt-3 overflow-x-auto"><table className="w-full text-small"><caption className="sr-only">Daily sales exact values</caption><thead><tr><th className="p-2 text-left">Date</th><th className="p-2 text-right">Orders</th><th className="p-2 text-right">Revenue</th></tr></thead><tbody>{data.sales.map((item) => <tr key={item.period} className="border-t border-line"><th className="p-2 text-left font-medium">{item.period}</th><td className="p-2 text-right tabular-nums">{item.orders}</td><td className="p-2 text-right tabular-nums">PKR {Number(item.revenue).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</td></tr>)}</tbody></table></div></> : <p className="py-6 text-small text-ink-muted">No sales in this period.</p>}</section>
      <div className="grid gap-x-12 md:grid-cols-2"><ReportTable title="Top items by quantity" headers={['Item', 'Quantity', 'Revenue']} rows={data.quantity.map((item) => [item.name, item.quantity, `PKR ${item.revenue}`])} /><ReportTable title="Top items by revenue" headers={['Item', 'Revenue', 'Quantity']} rows={data.revenue.map((item) => [item.name, `PKR ${item.revenue}`, item.quantity])} /><ReportTable title="Payment methods" headers={['Method', 'Orders', 'Revenue']} rows={data.breakdowns.payment_method.map((item) => [item.key.replaceAll('_', ' '), item.orders, `PKR ${item.revenue}`])} /><ReportTable title="Order types" headers={['Type', 'Orders', 'Revenue']} rows={data.breakdowns.order_type.map((item) => [item.key.replaceAll('_', ' '), item.orders, `PKR ${item.revenue}`])} /><ReportTable title="Cancellations by day" headers={['Date', 'Cancelled']} rows={data.cancellations.by_period.map((item) => [item.period, item.count])} /><ReportTable title="Cancellation reasons" headers={['Reason', 'Orders']} rows={data.cancellations.reasons.map((item) => [item.reason, item.count])} /></div>
      <section className="mt-8 border-t border-line-strong pt-5"><h2 className="font-display text-title">Preparation time</h2><p className="mt-3 text-small text-ink-muted">Confirmed to ready · cancelled orders excluded</p><div className="mt-5 grid grid-cols-2 gap-6 md:grid-cols-3"><Metric label="Completed timings" value={data.preparation.orders} /><Metric label="Average" value={data.preparation.average_minutes == null ? '—' : `${data.preparation.average_minutes} min`} /><Metric label="90th percentile" value={data.preparation.p90_minutes == null ? '—' : `${data.preparation.p90_minutes} min`} /></div></section>
    </>}
  </>
}
