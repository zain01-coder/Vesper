import { useCallback, useMemo, useRef, useState } from 'react'

import { fetchReservationAvailability } from '../api/reservations.js'
import { adminReservations } from '../api/adminReservations.js'
import { AdminDialog } from '../components/admin/AdminDialog.jsx'
import { Button } from '../components/ui/Button.jsx'
import { QueryError } from '../components/ui/QueryError.jsx'
import { Segmented } from '../components/ui/Segmented.jsx'
import { useQuery } from '../hooks/useQuery.js'
import '../styles/admin-reservations.css'

const KARACHI = 'Asia/Karachi'
const DATE_PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: KARACHI, year: 'numeric', month: '2-digit', day: '2-digit',
})
const STAFF_TIME = new Intl.DateTimeFormat('en-PK', {
  timeZone: KARACHI, hour: 'numeric', minute: '2-digit',
})
const PHONE_PATTERN = '^\\+?[0-9][0-9 \\-]{6,18}$'
const STATUS_LABELS = {
  requested: 'Requested', confirmed: 'Confirmed', seated: 'Seated', completed: 'Completed',
  cancelled: 'Cancelled', no_show: 'No show',
}

function karachiToday() {
  const parts = Object.fromEntries(DATE_PARTS.formatToParts(new Date()).map(({ type, value }) => [type, value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}

function reservationTime(value) {
  return STAFF_TIME.format(new Date(value))
}

function PageHeader({ title, children }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-5 border-b border-line-strong pb-6">
      <div>
        <h1>{title}</h1>
      </div>
      {children}
    </header>
  )
}

function ReservationAvailability({ date, partySize, selected, onSelect }) {
  const load = useCallback(
    (signal) => fetchReservationAvailability({ date, partySize }, signal),
    [date, partySize],
  )
  const { status, data, error, retry } = useQuery(load)
  if (status === 'loading') return <p role="status" className="py-4 text-small text-ink-muted">Checking available times…</p>
  if (status === 'error') return <div className="mt-3"><QueryError title="Availability could not be checked." error={error} onRetry={retry} /></div>
  const options = (data?.slots ?? []).map((slot) => ({ value: slot, label: reservationTime(slot) }))
  if (!options.length) return <p role="status" className="border-y border-line py-4 text-small text-ink-muted">No bookable times for this party on that date.</p>
  return (
    <Segmented
      legend="Available start times · Pakistan Standard Time"
      name="phone-booking-time"
      options={options}
      value={selected}
      onChange={onSelect}
      className="mt-4"
    />
  )
}

function PhoneBookingDialog({ open, onClose, onCreated }) {
  const [date, setDate] = useState(karachiToday)
  const [partySize, setPartySize] = useState(2)
  const [selectedSlot, setSelectedSlot] = useState('')
  const [details, setDetails] = useState({ contact_name: '', contact_phone: '', notes: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [pickerKey, setPickerKey] = useState(0)
  const busyRef = useRef(false)

  function changeDate(value) {
    setDate(value)
    setSelectedSlot('')
    setPickerKey((current) => current + 1)
  }

  function changePartySize(value) {
    const next = Math.max(1, Number(value) || 1)
    setPartySize(next)
    setSelectedSlot('')
    setPickerKey((current) => current + 1)
  }

  async function submit(event) {
    event.preventDefault()
    if (busyRef.current || !selectedSlot) return
    busyRef.current = true
    setBusy(true)
    setError('')
    try {
      const reservation = await adminReservations.createPhone({
        ...details,
        contact_name: details.contact_name.trim(),
        contact_phone: details.contact_phone.trim(),
        notes: details.notes.trim(),
        party_size: partySize,
        starts_at: selectedSlot,
      })
      onCreated(reservation)
      onClose()
    } catch (cause) {
      setError(cause.fields?.starts_at?.[0] || cause.fields?.contact_phone?.[0] || cause.message)
      if (cause.status === 409) {
        setSelectedSlot('')
        setPickerKey((current) => current + 1)
      }
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  return (
    <AdminDialog open={open} onClose={onClose} title="New phone booking" labelledBy="phone-booking-title">
      <form className="grid gap-5" onSubmit={submit}>
        {error && <p role="alert" className="border-l-2 border-danger pl-3 text-small text-ink">{error}</p>}
        <p className="text-small text-ink-muted">The server will assign a suitable table. Times use Pakistan Standard Time.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-2 text-small font-medium text-ink" htmlFor="phone-date">
            Date
            <input id="phone-date" type="date" min={karachiToday()} required value={date} onChange={(event) => changeDate(event.target.value)} className="min-h-touch w-full border border-line-strong bg-base px-3 text-body tabular-nums text-ink" />
          </label>
          <label className="grid gap-2 text-small font-medium text-ink" htmlFor="phone-party">
            Party size
            <input id="phone-party" type="number" min="1" required value={partySize} onChange={(event) => changePartySize(event.target.value)} className="min-h-touch w-full border border-line-strong bg-base px-3 text-body tabular-nums text-ink" />
          </label>
        </div>
        {date && <ReservationAvailability key={`${date}-${partySize}-${pickerKey}`} date={date} partySize={partySize} selected={selectedSlot} onSelect={setSelectedSlot} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-2 text-small font-medium text-ink" htmlFor="phone-name">
            Customer name
            <input id="phone-name" autoComplete="name" required maxLength={120} value={details.contact_name} onChange={(event) => setDetails({ ...details, contact_name: event.target.value })} className="min-h-touch w-full border border-line-strong bg-base px-3 text-body text-ink" />
          </label>
          <label className="grid gap-2 text-small font-medium text-ink" htmlFor="phone-number">
            Phone number
            <input id="phone-number" type="tel" inputMode="tel" autoComplete="tel" pattern={PHONE_PATTERN} required maxLength={20} value={details.contact_phone} onChange={(event) => setDetails({ ...details, contact_phone: event.target.value })} className="min-h-touch w-full border border-line-strong bg-base px-3 text-body text-ink" />
          </label>
        </div>
        <label className="grid gap-2 text-small font-medium text-ink" htmlFor="phone-notes">
          Notes <span className="font-normal text-ink-faint">(optional)</span>
          <textarea id="phone-notes" rows="2" maxLength={500} value={details.notes} onChange={(event) => setDetails({ ...details, notes: event.target.value })} className="w-full border border-line-strong bg-base px-3 py-2 text-body text-ink" />
        </label>
        <div className="flex flex-wrap gap-3 border-t border-line pt-5">
          <Button type="submit" disabled={!selectedSlot || busy} aria-busy={busy}>{busy ? 'Saving booking…' : 'Create booking'}</Button>
          <Button variant="ghost" disabled={busy} onClick={onClose}>Close</Button>
        </div>
      </form>
    </AdminDialog>
  )
}

function TableOptionsDialog({ reservation, onClose, onReassigned }) {
  const load = useCallback((signal) => adminReservations.tableOptions(reservation.id, signal), [reservation.id])
  const { status, data, error, retry } = useQuery(load)
  const [selected, setSelected] = useState(reservation.table)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  async function reassign(event) {
    event.preventDefault()
    if (!selected || busy) return
    setBusy(true)
    setActionError('')
    try {
      await adminReservations.reassignTable(reservation.id, selected)
      onReassigned()
      onClose()
    } catch (cause) {
      setActionError(cause.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AdminDialog open onClose={onClose} title={`Reassign reservation ${reservation.id}`} labelledBy="reassign-title">
      <form onSubmit={reassign}>
        <p className="text-small text-ink-muted">Choose an active table with enough seats. Conflicts are listed below each unavailable table.</p>
        {actionError && <p role="alert" className="mt-4 border-l-2 border-danger pl-3 text-small">{actionError}</p>}
        {status === 'loading' && <p role="status" className="py-6 text-small text-ink-muted">Checking table conflicts…</p>}
        {status === 'error' && <div className="mt-4"><QueryError title="Table conflicts could not be loaded." error={error} onRetry={retry} /></div>}
        {status === 'success' && (
          <fieldset className="mt-5">
            <legend className="label text-ink-muted">Tables for {reservation.party_size} {reservation.party_size === 1 ? 'guest' : 'guests'}</legend>
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {data.map((option) => (
                <li key={option.id} className="py-3">
                  <label className={`flex min-h-touch gap-3 ${option.available ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}>
                    <input type="radio" name="reassign-table" value={option.id} checked={Number(selected) === option.id} disabled={!option.available} onChange={() => setSelected(option.id)} className="mt-1 accent-signal" />
                    <span className="min-w-0">
                      <span className="block text-small font-semibold text-ink">{option.label} · {option.capacity} seats{option.is_current ? ' · current table' : ''}</span>
                      {option.available ? <span className="text-small text-ink-muted">Available for this time</span> : (
                        <span className="block text-small text-ink-muted">
                          {option.conflicts.map((conflict) => `#${conflict.id} at ${reservationTime(conflict.starts_at)} · ${conflict.party_size} guests`).join('; ')}
                        </span>
                      )}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            {!data.some((option) => option.available && !option.is_current) && <p className="mt-3 text-small text-ink-faint">No other conflict-free table can take this booking.</p>}
          </fieldset>
        )}
        <div className="mt-5 flex flex-wrap gap-3">
          <Button type="submit" disabled={status !== 'success' || busy || !data?.some((option) => option.id === Number(selected) && option.available && !option.is_current)}>{busy ? 'Reassigning…' : 'Reassign table'}</Button>
          <Button variant="ghost" disabled={busy} onClick={onClose}>Close</Button>
        </div>
      </form>
    </AdminDialog>
  )
}

function ReservationActions({ reservation, onChanged, onReassign }) {
  const [busyStatus, setBusyStatus] = useState('')
  const [error, setError] = useState('')
  async function changeStatus(next) {
    setBusyStatus(next)
    setError('')
    try {
      await adminReservations.changeStatus(reservation.id, next)
      onChanged()
    } catch (cause) {
      setError(cause.message)
    } finally {
      setBusyStatus('')
    }
  }
  return (
    <div className="flex flex-wrap gap-2 sm:justify-end">
      {reservation.allowed_next_statuses.map((next) => (
        <button key={next} type="button" disabled={Boolean(busyStatus)} onClick={() => changeStatus(next)} className="min-h-11 border border-line-strong px-3 text-small font-medium text-ink hover:bg-surface-2 disabled:opacity-50">
          {busyStatus === next ? 'Saving…' : STATUS_LABELS[next]}
        </button>
      ))}
      {reservation.status !== 'completed' && reservation.status !== 'cancelled' && reservation.status !== 'no_show' && (
        <button type="button" disabled={Boolean(busyStatus)} onClick={onReassign} className="min-h-11 border border-signal px-3 text-small font-semibold text-signal hover:bg-surface-2">Change table</button>
      )}
      {error && <p role="alert" className="w-full text-small text-danger">{error}</p>}
    </div>
  )
}

function ReservationResults({ filters }) {
  const load = useCallback((signal) => adminReservations.day(filters, signal), [filters])
  const { status, data, error, retry } = useQuery(load)
  const [selected, setSelected] = useState(null)
  if (status === 'loading') return <p role="status" className="py-12 text-small text-ink-muted">Loading reservations…</p>
  if (status === 'error') return <div className="mt-6"><QueryError title="Reservations could not be loaded." error={error} onRetry={retry} /></div>
  if (!data.length) return <p role="status" className="mt-6 border-y border-line py-8 text-small text-ink-muted">No reservations match this date and these filters.</p>

  return (
    <>
      <p className="mt-6 text-small text-ink-faint tabular-nums">{data.length} {data.length === 1 ? 'reservation' : 'reservations'} · sorted by start time</p>
      <ol className="mt-2 border-t border-line-strong">
        {data.map((reservation) => (
          <li key={reservation.id} className="grid gap-4 border-b border-line py-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
            <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4 gap-y-1 sm:grid-cols-[5.5rem_minmax(0,1fr)]">
              <time dateTime={reservation.starts_at} className="row-span-2 pt-0.5 text-item font-semibold tabular-nums text-ink">{reservationTime(reservation.starts_at)}</time>
              <p className="min-w-0 text-small font-semibold text-ink">Table {reservation.table_label} <span className="font-normal text-ink-muted">· {reservation.party_size} {reservation.party_size === 1 ? 'guest' : 'guests'}</span></p>
              <p className="break-words text-small text-ink-muted">{reservation.contact_name || 'Phone booking'} · <a href={`tel:${reservation.contact_phone}`} className="underline underline-offset-4">{reservation.contact_phone}</a></p>
              <div className="col-start-2 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="border border-line-strong px-2 py-1 text-micro font-semibold text-ink">{reservation.status_label}</span>
                {reservation.notes && <span className="text-small text-ink-faint">{reservation.notes}</span>}
              </div>
            </div>
            <ReservationActions reservation={reservation} onChanged={retry} onReassign={() => setSelected(reservation)} />
          </li>
        ))}
      </ol>
      {selected && <TableOptionsDialog reservation={selected} onClose={() => setSelected(null)} onReassigned={retry} />}
    </>
  )
}

export default function AdminReservations() {
  const [date, setDate] = useState(karachiToday)
  const [status, setStatus] = useState('')
  const [table, setTable] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [phoneOpen, setPhoneOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const tableLoader = useCallback((signal) => adminReservations.tables(signal), [])
  const { status: tableState, data: tableData, error: tableError, retry: retryTables } = useQuery(tableLoader)
  const tables = tableData ?? []
  const filters = useMemo(() => ({ date, status, table }), [date, status, table])
  const filterKey = `${date}-${status}-${table}-${reloadKey}`

  return (
    <>
      <PageHeader title="Reservations">
        <Button onClick={() => { setNotice(''); setPhoneOpen(true) }}>New phone booking</Button>
      </PageHeader>
      {notice && <p role="status" className="mt-4 border-l-2 border-signal pl-3 text-small text-ink">{notice}</p>}

      <section aria-label="Reservation day filters" className="mt-6 grid gap-4 border-b border-line pb-6 sm:grid-cols-3">
        <label className="grid gap-2 text-small font-medium text-ink" htmlFor="reservation-filter-date">
          Service date <span className="text-ink-faint">Asia/Karachi</span>
          <input id="reservation-filter-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} className="min-h-touch w-full border border-line-strong bg-base px-3 text-body tabular-nums text-ink" />
        </label>
        <label className="grid gap-2 text-small font-medium text-ink" htmlFor="reservation-filter-status">
          Status
          <select id="reservation-filter-status" value={status} onChange={(event) => setStatus(event.target.value)} className="min-h-touch w-full border border-line-strong bg-base px-3 text-body text-ink">
            <option value="">All statuses</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="grid gap-2 text-small font-medium text-ink" htmlFor="reservation-filter-table">
          Table
          <select id="reservation-filter-table" value={table} onChange={(event) => setTable(event.target.value)} disabled={tableState === 'loading'} className="min-h-touch w-full border border-line-strong bg-base px-3 text-body text-ink disabled:opacity-60">
            <option value="">All tables</option>
            {tables.filter((item) => item.is_active).map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
      </section>
      {tableState === 'error' && <div className="mt-4"><QueryError title="Tables could not be loaded for the filter." error={tableError} onRetry={retryTables} /></div>}
      <ReservationResults key={filterKey} filters={filters} tables={tables} />
      {phoneOpen && (
        <PhoneBookingDialog
          open
          onClose={() => setPhoneOpen(false)}
          onCreated={(reservation) => {
            const parts = Object.fromEntries(DATE_PARTS.formatToParts(new Date(reservation.starts_at)).map(({ type, value }) => [type, value]))
            setDate(`${parts.year}-${parts.month}-${parts.day}`)
            setNotice(`Phone booking ${reservation.id} created for ${reservation.contact_name || reservation.contact_phone}.`)
            setReloadKey((current) => current + 1)
          }}
        />
      )}
    </>
  )
}
