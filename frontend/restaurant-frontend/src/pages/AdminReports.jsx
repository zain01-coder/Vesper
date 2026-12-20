import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '../components/ui/Button.jsx'
import { PageHeader } from '../components/admin/PageHeader.jsx'
import { StatStrip } from '../components/admin/StatStrip.jsx'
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

function sentence(key) { const text = key.replaceAll('_', ' '); return text.charAt(0).toUpperCase() + text.slice(1) }
function SectionHead({ id, title, children }) {
  return <div className="operator-section-head"><h2 id={id} className="operator-subhead">{title}</h2>{children}</div>
}
function ReportTable({ title, headers, rows, empty = 'No data in this period.' }) {
  const id = `report-${title.toLowerCase().replace(/[^a-z]+/g, '-')}`
  return <section aria-labelledby={id} className="mt-10"><SectionHead id={id} title={title} />{rows.length ? <div className="overflow-x-auto"><table className="w-full border-collapse text-left text-small"><thead><tr>{headers.map((h, i) => <th key={h} scope="col" className={`label border-b border-line py-3 pr-3 font-semibold text-ink-muted ${i ? 'text-right' : ''}`}>{h}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={`${title}-${i}`} className="border-b border-line"><th scope="row" className="py-3 pr-3 font-medium">{row[0]}</th>{row.slice(1).map((cell, j) => <td key={j} className="py-3 pl-3 text-right tabular-nums">{cell}</td>)}</tr>)}</tbody></table></div> : <p className="py-5 text-small text-ink-muted">{empty}</p>}</section>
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
  const money = (value) => `PKR ${Number(value).toLocaleString('en-PK', { minimumFractionDigits: 2 })}`
  const minutesOrDash = (value) => value == null ? '—' : `${value} min`
  const editRange = (key, value) => { setState('loading'); setError(''); setRange((r) => ({ ...r, [key]: value })) }
  return <>
    <PageHeader title="Reports" description="Sales and operations. Dates and times use Asia/Karachi."><Button onClick={exportCsv} disabled={exporting}>{exporting ? 'Preparing CSV…' : 'Export CSV'}</Button></PageHeader>
    <fieldset className="mt-6 flex flex-wrap items-end gap-4"><legend className="sr-only">Report period</legend><label className="operator-field w-48">Date range<select value={preset} onChange={(e) => choosePreset(e.target.value)} className="operator-control"><option value="today">Today</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="month">This month</option><option value="custom">Custom</option></select></label>{preset === 'custom' && <><label className="operator-field w-48">Start date<input type="date" value={range.start} max={range.end} onChange={(e) => editRange('start', e.target.value)} className="operator-control tabular-nums" /></label><label className="operator-field w-48">End date<input type="date" value={range.end} min={range.start} max={karachiToday()} onChange={(e) => editRange('end', e.target.value)} className="operator-control tabular-nums" /></label></>}<p className="pb-3 text-small text-ink-muted tabular-nums">{range.start === range.end ? range.start : `${range.start} to ${range.end}`}</p></fieldset>
    {error && <div role="alert" className="operator-notice mt-6 flex flex-wrap items-center justify-between gap-3" data-tone="danger"><span>{error}</span><Button variant="ghost" size="sm" onClick={() => { setState('loading'); setError(''); const controller = new AbortController(); load(controller.signal) }}>Retry</Button></div>}
    {state === 'loading' && <p role="status" className="py-12 text-small text-ink-muted">Loading reports…</p>}
    {state === 'success' && <>
      <StatStrip label="Period summary" className="mt-8" items={[['Sales', money(totalRevenue)], ['Orders', data.sales.reduce((sum, row) => sum + row.orders, 0)], ['Cancellation rate', `${(data.cancellations.rate * 100).toFixed(1)}%`], ['Average prep', minutesOrDash(data.preparation.average_minutes)]]} />
      <section aria-labelledby="sales-over-time" className="mt-10"><SectionHead id="sales-over-time" title="Sales over time"><p className="tabular-nums">{money(totalRevenue)} total</p></SectionHead>{data.sales.length ? <><div role="img" aria-label="Daily sales chart. Exact values are listed in the table below." className="mt-5 flex h-chart items-end gap-2 overflow-x-auto border-b border-line-strong">{data.sales.map((item) => <div key={item.period} className="flex h-full max-w-16 min-w-8 flex-1 flex-col items-center justify-end gap-2"><div title={`${item.period}: PKR ${item.revenue}`} className="w-full rounded-t-frame bg-signal" style={{ height: `${Math.max(2, Number(item.revenue) / chartMax * 100)}%` }} /><span className="pb-2 text-micro tabular-nums text-ink-muted">{item.period.slice(5)}</span></div>)}</div><div className="mt-4 overflow-x-auto"><table className="w-full text-small"><caption className="sr-only">Daily sales exact values</caption><thead><tr><th scope="col" className="label py-2 pr-3 text-left font-semibold text-ink-muted">Date</th><th scope="col" className="label py-2 pl-3 text-right font-semibold text-ink-muted">Orders</th><th scope="col" className="label py-2 pl-3 text-right font-semibold text-ink-muted">Revenue</th></tr></thead><tbody>{data.sales.map((item) => <tr key={item.period} className="border-t border-line"><th scope="row" className="py-2 pr-3 text-left font-medium tabular-nums">{item.period}</th><td className="py-2 pl-3 text-right tabular-nums">{item.orders}</td><td className="py-2 pl-3 text-right tabular-nums">{money(item.revenue)}</td></tr>)}</tbody></table></div></> : <p className="py-6 text-small text-ink-muted">No sales in this period.</p>}</section>
      <div className="grid gap-x-12 md:grid-cols-2"><ReportTable title="Top items by quantity" headers={['Item', 'Quantity', 'Revenue']} rows={data.quantity.map((item) => [item.name, item.quantity, `PKR ${item.revenue}`])} /><ReportTable title="Top items by revenue" headers={['Item', 'Revenue', 'Quantity']} rows={data.revenue.map((item) => [item.name, `PKR ${item.revenue}`, item.quantity])} /><ReportTable title="Payment methods" headers={['Method', 'Orders', 'Revenue']} rows={data.breakdowns.payment_method.map((item) => [sentence(item.key), item.orders, `PKR ${item.revenue}`])} /><ReportTable title="Order types" headers={['Type', 'Orders', 'Revenue']} rows={data.breakdowns.order_type.map((item) => [sentence(item.key), item.orders, `PKR ${item.revenue}`])} /><ReportTable title="Cancellations by day" headers={['Date', 'Cancelled']} rows={data.cancellations.by_period.map((item) => [item.period, item.count])} /><ReportTable title="Cancellation reasons" headers={['Reason', 'Orders']} rows={data.cancellations.reasons.map((item) => [item.reason, item.count])} /></div>
      <section aria-labelledby="prep-time" className="mt-10"><SectionHead id="prep-time" title="Preparation time"><p>Confirmed to ready · cancelled orders excluded</p></SectionHead><StatStrip label="Preparation time" className="mt-5" items={[['Completed timings', data.preparation.orders], ['Average', minutesOrDash(data.preparation.average_minutes)], ['90th percentile', minutesOrDash(data.preparation.p90_minutes)]]} /></section>
    </>}
  </>
}
