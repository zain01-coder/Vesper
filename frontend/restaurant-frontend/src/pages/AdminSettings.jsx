import { useCallback, useEffect, useState } from 'react'

import { adminReservations } from '../api/adminReservations.js'
import { api } from '../api/client.js'
import { useAuth } from '../auth/useAuth.js'
import { PageHeader } from '../components/admin/PageHeader.jsx'
import { Button } from '../components/ui/Button.jsx'
import { QueryError } from '../components/ui/QueryError.jsx'
import { useQuery } from '../hooks/useQuery.js'
import { storedTaxRateToPercent, taxRatePercentToStored } from '../lib/taxRate.js'

const RULE_FIELDS = [
  { name: 'booking_slot_minutes', label: 'Booking slot length', unit: 'minutes', min: 5, max: 480 },
  { name: 'default_dining_minutes', label: 'Default dining duration', unit: 'minutes', min: 15, max: 480 },
  { name: 'maximum_party_size', label: 'Maximum party size', unit: 'guests', min: 1, max: 100 },
  { name: 'booking_window_days', label: 'Booking window', unit: 'days', min: 1, max: 365 },
  { name: 'minimum_lead_minutes', label: 'Minimum lead time', unit: 'minutes', min: 0, max: 10080 },
  { name: 'cancellation_cutoff_hours', label: 'Customer cancellation cut-off', unit: 'hours', min: 0, max: 168 },
]

function RestaurantSettingsPanel() {
  const [values,setValues]=useState(null);const [error,setError]=useState('');const [saved,setSaved]=useState(false);const [saving,setSaving]=useState(false)
  const withPercent = (record) => ({ ...record, tax_rate_percent: storedTaxRateToPercent(record.tax_rate) })
  useEffect(()=>{let live=true;api.get('/settings/').then(v=>{if(live)setValues(withPercent(v))}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[])
  const set=(name,value)=>setValues(current=>({...current,[name]:value}))
  const save=async(event)=>{event.preventDefault();setSaving(true);setError('');try{const {tax_rate_percent,...rest}=values;setValues(withPercent(await api.put('/settings/',{...rest,tax_rate:taxRatePercentToStored(tax_rate_percent),free_delivery_threshold:values.free_delivery_threshold===''?null:values.free_delivery_threshold})));setSaved(true)}catch(e){setError(e.message)}finally{setSaving(false)}}
  const fields=[['restaurant_name','Restaurant name','text'],['contact_phone','Contact phone','tel'],['delivery_fee','Delivery fee (PKR)','number'],['free_delivery_threshold','Free delivery threshold (PKR)','number'],['target_prep_minutes','Target preparation (minutes)','number']]
  return <form onSubmit={save} aria-labelledby="restaurant-settings-title" className="mt-10">
    <div className="operator-section-head"><h2 id="restaurant-settings-title" className="text-title">Restaurant and orders</h2></div>
    <p className="operator-notice mt-5">SAMPLE values: confirm each value with the restaurant owner before launch. Changes apply to new orders only.</p>
    {error&&<p role="alert" className="operator-notice mt-4" data-tone="danger">{error}</p>}
    {!values?<p role="status" className="py-8 text-small text-ink-muted">Loading restaurant settings…</p>:<>
      <div className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">{fields.map(([key,label,type])=><label key={key} className="operator-field">{label}<input type={type} min={type==='number'?'0':undefined} step={type==='number'?'0.01':undefined} inputMode={type==='number'?'decimal':undefined} value={values[key]??''} onChange={e=>{set(key,e.target.value);setSaved(false)}} required={key!=='free_delivery_threshold'} className="operator-control tabular-nums" />{key==='free_delivery_threshold'&&<span className="operator-hint">Optional. Leave empty for no free delivery.</span>}</label>)}<label className="operator-field">Tax rate (%)<input type="number" min="0" max="100" step="0.01" inputMode="decimal" value={values.tax_rate_percent} onChange={e=>{set('tax_rate_percent',e.target.value);setSaved(false)}} required className="operator-control tabular-nums" /><span className="operator-hint">SAMPLE: confirm with the restaurant owner.</span></label></div>
      <fieldset className="mt-6 grid gap-1 border-t border-line pt-4"><legend className="sr-only">Ordering</legend>{[['is_accepting_orders','Accepting orders'],['auto_confirm_orders','Automatically confirm orders']].map(([key,label])=><label key={key} className="flex min-h-touch items-center gap-3 text-small font-medium"><input type="checkbox" className="size-4" checked={Boolean(values[key])} onChange={e=>{set(key,e.target.checked);setSaved(false)}} />{label}</label>)}</fieldset>
      <div className="mt-6 flex flex-wrap items-center gap-4"><Button type="submit" disabled={saving} aria-busy={saving}>{saving?'Saving…':'Save restaurant settings'}</Button>{saved&&<p role="status" className="text-small text-ink-muted">Settings saved.</p>}</div>
    </>}
  </form>
}

function RulesForm({ initial, canEdit }) {
  const [draft, setDraft] = useState(() => ({
    ...initial,
    opening_hours: initial.opening_hours.map((row) => ({ ...row })),
  }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  function changeRule(name, value) {
    setDraft((current) => ({ ...current, [name]: value }))
    setSaved(false)
  }

  function changeHours(weekday, name, value) {
    setDraft((current) => ({
      ...current,
      opening_hours: current.opening_hours.map((row) => row.weekday === weekday ? { ...row, [name]: value } : row),
    }))
    setSaved(false)
  }

  async function submit(event) {
    event.preventDefault()
    if (!canEdit || saving) return
    const invalid = draft.opening_hours.find((row) => !row.is_closed && row.opens_at === row.closes_at)
    if (invalid) {
      setError(`${invalid.weekday_label}: opening and closing times cannot be identical.`)
      return
    }
    setSaving(true)
    setError('')
    setSaved(false)
    const payload = {
      ...Object.fromEntries(RULE_FIELDS.map(({ name }) => [name, Number(draft[name])])),
      require_verified_email_to_order: Boolean(draft.require_verified_email_to_order),
      opening_hours: draft.opening_hours.map(({ weekday, is_closed, opens_at, closes_at }) => ({ weekday, is_closed, opens_at, closes_at })),
    }
    try {
      const updated = await adminReservations.updateBookingRules(payload)
      setDraft(updated)
      setSaved(true)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-5">
      {!canEdit && <p className="operator-notice mb-4" data-tone="muted">You can view these values. Only an admin can change them.</p>}
      <p className="operator-notice">
        Initial values are SAMPLE suggestions. Replace them with the restaurant's real hours and booking rules before opening online reservations.
      </p>
      <section aria-labelledby="opening-hours-heading" className="mt-8">
        <div className="border-b border-line-strong pb-3">
          <h3 id="opening-hours-heading" className="operator-subhead">Opening hours</h3>
          <p className="mt-1 text-small text-ink-muted">All times are Asia/Karachi. A close time earlier than the open time means service continues after midnight.</p>
        </div>
        <div aria-hidden="true" className="hidden gap-x-4 border-b border-line py-2 sm:grid sm:grid-cols-[minmax(7rem,1fr)_6rem_minmax(8rem,12rem)_minmax(8rem,12rem)]"><span className="label text-ink-faint">Day</span><span className="label text-ink-faint">Closed</span><span className="label text-ink-faint">Opens</span><span className="label text-ink-faint">Closes</span></div>
        <div className="divide-y divide-line border-b border-line">
          {draft.opening_hours.map((row) => (
            <fieldset key={row.weekday} className="grid grid-cols-2 items-end gap-x-4 gap-y-2 py-3 sm:grid-cols-[minmax(7rem,1fr)_6rem_minmax(8rem,12rem)_minmax(8rem,12rem)]">
              <legend className="sr-only">{row.weekday_label} hours</legend>
              <p className="flex min-h-touch items-center text-small font-semibold text-ink">{row.weekday_label}</p>
              <label className="flex min-h-touch items-center gap-3 text-small text-ink">
                <input type="checkbox" checked={row.is_closed} disabled={!canEdit || saving} onChange={(event) => changeHours(row.weekday, 'is_closed', event.target.checked)} className="size-4" />
                Closed
              </label>
              <label className="grid gap-1 text-micro text-ink-muted">
                <span className="sm:sr-only">Opens</span>
                <input type="time" value={row.opens_at} disabled={!canEdit || saving || row.is_closed} onChange={(event) => changeHours(row.weekday, 'opens_at', event.target.value)} className="operator-control tabular-nums" />
              </label>
              <label className="grid gap-1 text-micro text-ink-muted">
                <span className="sm:sr-only">Closes</span>
                <input type="time" value={row.closes_at} disabled={!canEdit || saving || row.is_closed} onChange={(event) => changeHours(row.weekday, 'closes_at', event.target.value)} className="operator-control tabular-nums" />
              </label>
            </fieldset>
          ))}
        </div>
      </section>

      <section aria-labelledby="order-verification-heading" className="mt-10">
        <div className="border-b border-line-strong pb-3">
          <h3 id="order-verification-heading" className="operator-subhead">Order verification</h3>
          <p className="mt-1 text-small text-ink-muted">Browsing, reservations, and adding items to the cart remain available either way.</p>
        </div>
        <label className="flex min-h-touch items-center gap-3 border-b border-line py-4 text-small font-medium text-ink">
          <input type="checkbox" checked={Boolean(draft.require_verified_email_to_order)} disabled={!canEdit || saving} onChange={(event) => changeRule('require_verified_email_to_order', event.target.checked)} className="size-4" />
          Require a verified email address to place an order
        </label>
        <p className="mt-3 text-micro text-ink-faint">SAMPLE default: off. Only admins can change this setting.</p>
      </section>

      <section aria-labelledby="booking-rules-heading" className="mt-10">
        <div className="border-b border-line-strong pb-3">
          <h3 id="booking-rules-heading" className="operator-subhead">Booking rules</h3>
          <p className="mt-1 text-small text-ink-muted">The server applies these rules when it returns times and confirms a booking.</p>
        </div>
        <div className="grid gap-x-8 sm:grid-cols-2">
          {RULE_FIELDS.map((field) => (
            <label key={field.name} htmlFor={field.name} className="operator-field border-b border-line py-4">
              {field.label}
              <span className="flex items-center gap-3">
                <input id={field.name} type="number" min={field.min} max={field.max} required value={draft[field.name]} disabled={!canEdit || saving} onChange={(event) => changeRule(field.name, event.target.value)} className="operator-control tabular-nums" />
                <span className="w-16 shrink-0 text-small font-normal text-ink-muted">{field.unit}</span>
              </span>
              <span className="operator-hint">Allowed: {field.min} to {field.max} {field.unit}.</span>
            </label>
          ))}
        </div>
      </section>

      <p className="mt-8 text-small text-ink-muted">
        Changes apply to future bookings only. Existing reservations keep their booked date, time, duration, and table assignment.
      </p>
      {error && <p role="alert" className="operator-notice mt-5" data-tone="danger">{error}</p>}
      {saved && <p role="status" className="mt-5 text-small text-ink-muted">Booking settings saved.</p>}
      {canEdit && <Button type="submit" disabled={saving} aria-busy={saving} className="mt-6">{saving ? 'Saving settings...' : 'Save booking settings'}</Button>}
    </form>
  )
}

export default function AdminSettings() {
  const { user } = useAuth()
  const load = useCallback((signal) => adminReservations.bookingRules(signal), [])
  const { status, data, error, retry } = useQuery(load)
  return (
    <>
      <PageHeader title="Settings" description="Restaurant operating, pricing and reservation values." />
      {user?.role === 'admin' && <RestaurantSettingsPanel />}
      <section className="mt-14" aria-labelledby="booking-settings-title">
        <div className="operator-section-head"><h2 id="booking-settings-title" className="text-title">Reservations</h2></div>
        {status === 'loading' && <p role="status" className="py-8 text-small text-ink-muted">Loading reservation settings…</p>}
        {status === 'error' && <div className="mt-6"><QueryError title="Reservation settings could not be loaded." error={error} onRetry={retry} /></div>}
        {status === 'success' && <RulesForm key={JSON.stringify(data)} initial={data} canEdit={user?.role === 'admin'} />}
      </section>
    </>
  )
}

