import { useCallback, useState } from 'react'

import { adminReservations } from '../api/adminReservations.js'
import { AdminDialog } from '../components/admin/AdminDialog.jsx'
import { Button } from '../components/ui/Button.jsx'
import { QueryError } from '../components/ui/QueryError.jsx'
import { useQuery } from '../hooks/useQuery.js'
import '../styles/admin-reservations.css'

const KARACHI_DATE = new Intl.DateTimeFormat('en-PK', {
  timeZone: 'Asia/Karachi', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
})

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

function TableFormDialog({ table, onClose, onSaved }) {
  const [label, setLabel] = useState(table?.label ?? '')
  const [capacity, setCapacity] = useState(table?.capacity ?? 2)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const payload = { label: label.trim(), capacity: Number(capacity) }
      if (table) await adminReservations.updateTable(table.id, payload)
      else await adminReservations.createTable(payload)
      onSaved()
      onClose()
    } catch (cause) {
      setError(cause.fields?.label?.[0] || cause.fields?.capacity?.[0] || cause.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AdminDialog open onClose={onClose} title={table ? `Edit ${table.label}` : 'Add a table'} labelledBy="table-form-title">
      <form onSubmit={submit} className="grid gap-5">
        {error && <p role="alert" className="border-l-2 border-danger pl-3 text-small text-ink">{error}</p>}
        <label htmlFor="table-label" className="grid gap-2 text-small font-medium text-ink">
          Table label
          <input id="table-label" required maxLength={40} value={label} onChange={(event) => setLabel(event.target.value)} className="min-h-touch w-full border border-line-strong bg-base px-3 text-body text-ink" />
        </label>
        <label htmlFor="table-capacity" className="grid gap-2 text-small font-medium text-ink">
          Seats
          <input id="table-capacity" type="number" min="1" max="32767" required value={capacity} onChange={(event) => setCapacity(event.target.value)} className="min-h-touch w-full border border-line-strong bg-base px-3 text-body tabular-nums text-ink" />
        </label>
        <div className="flex flex-wrap gap-3 border-t border-line pt-5">
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : table ? 'Save changes' : 'Add table'}</Button>
          <Button variant="ghost" disabled={busy} onClick={onClose}>Close</Button>
        </div>
      </form>
    </AdminDialog>
  )
}

function DeactivateDialog({ table, onClose, onDeactivated }) {
  const future = table.future_reservations ?? []
  const [hasPlan, setHasPlan] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function deactivate() {
    if (busy || (future.length > 0 && !hasPlan)) return
    setBusy(true)
    setError('')
    try {
      await adminReservations.deactivateTable(table.id, future.length ? { future_plan: 'reassign' } : {})
      onDeactivated()
      onClose()
    } catch (cause) {
      setError(cause.fields?.future_plan?.[0] || cause.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AdminDialog open onClose={onClose} title={`Deactivate ${table.label}?`} labelledBy="table-deactivate-title">
      {future.length ? (
        <>
          <p className="border-l-2 border-danger pl-3 text-small font-semibold text-ink">
            {future.length} future {future.length === 1 ? 'reservation uses' : 'reservations use'} this table. They need a safe plan before the table can be deactivated.
          </p>
          <p className="mt-4 text-small text-ink-muted">The plan is to move every booking to the smallest available active table with enough seats. If any booking conflicts, the server will refuse the change and leave this table active.</p>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {future.map((reservation) => (
              <li key={reservation.id} className="py-3 text-small">
                <span className="font-semibold tabular-nums text-ink">#{reservation.id}</span>
                <span className="ml-2 text-ink-muted">{KARACHI_DATE.format(new Date(reservation.starts_at))} · {reservation.party_size} guests · {reservation.status_label}</span>
              </li>
            ))}
          </ul>
          <label className="mt-5 flex min-h-touch items-start gap-3 text-small text-ink">
            <input type="checkbox" checked={hasPlan} onChange={(event) => setHasPlan(event.target.checked)} className="mt-1 accent-signal" />
            <span>I have reviewed these bookings and want the system to reassign them before deactivation.</span>
          </label>
        </>
      ) : (
        <p className="text-small text-ink-muted">This table will stop appearing in new availability. Existing reservation history remains available.</p>
      )}
      {error && <p role="alert" className="mt-4 border-l-2 border-danger pl-3 text-small text-ink">{error}</p>}
      <div className="mt-6 flex flex-wrap gap-3 border-t border-line pt-5">
        <Button variant="danger" disabled={busy || (future.length > 0 && !hasPlan)} onClick={deactivate}>{busy ? 'Reassigning and deactivating…' : future.length ? 'Reassign and deactivate' : 'Deactivate table'}</Button>
        <Button variant="ghost" disabled={busy} onClick={onClose}>Keep active</Button>
      </div>
    </AdminDialog>
  )
}

function TableRow({ table, onEdit, onDeactivate, onReactivate }) {
  return (
    <li className="grid gap-4 border-b border-line py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 className="text-item font-semibold text-ink">{table.label}</h3>
          <p className="text-small tabular-nums text-ink-muted">{table.capacity} {table.capacity === 1 ? 'seat' : 'seats'}</p>
          <span className="border border-line-strong px-2 py-1 text-micro font-semibold text-ink">{table.is_active ? 'Active' : 'Inactive'}</span>
        </div>
        <p className="mt-2 text-small text-ink-faint tabular-nums">{table.future_reservations.length} future active {table.future_reservations.length === 1 ? 'reservation' : 'reservations'}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onEdit} className="min-h-11 border border-line-strong px-4 text-small font-medium text-ink hover:bg-surface-2">Edit</button>
        {table.is_active ? (
          <button type="button" onClick={onDeactivate} className="min-h-11 border border-danger px-4 text-small font-medium text-danger hover:bg-surface-2">Deactivate</button>
        ) : (
          <button type="button" onClick={onReactivate} className="min-h-11 border border-line-strong px-4 text-small font-medium text-ink hover:bg-surface-2">Reactivate</button>
        )}
      </div>
    </li>
  )
}

export default function AdminTables() {
  const [editing, setEditing] = useState(null)
  const [deactivating, setDeactivating] = useState(null)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const loader = useCallback((signal) => adminReservations.tables(signal), [])
  const { status, data, error, retry } = useQuery(loader)
  const tables = data ?? []
  const refresh = retry
  const activeTables = tables.filter((table) => table.is_active)
  const inactiveTables = tables.filter((table) => !table.is_active)

  async function reactivate(table) {
    setActionError('')
    try {
      await adminReservations.updateTable(table.id, { is_active: true })
      setNotice(`${table.label} is active for new bookings.`)
      refresh()
    } catch (cause) {
      setActionError(cause.message)
    }
  }

  return (
    <>
      <PageHeader title="Tables">
        <Button onClick={() => setEditing({ mode: 'new' })}>Add table</Button>
      </PageHeader>
      {notice && <p role="status" className="mt-4 border-l-2 border-signal pl-3 text-small text-ink">{notice}</p>}
      {actionError && <p role="alert" className="mt-4 border-l-2 border-danger pl-3 text-small text-ink">{actionError}</p>}
      {status === 'loading' && <p role="status" className="py-12 text-small text-ink-muted">Loading tables…</p>}
      {status === 'error' && <div className="mt-6"><QueryError title="Tables could not be loaded." error={error} onRetry={retry} /></div>}
      {status === 'success' && (
        tables.length ? (
          <>
            <section aria-labelledby="active-tables-heading" className="mt-8">
              <h2 id="active-tables-heading" className="font-display text-title text-ink">Active tables</h2>
              {activeTables.length ? <ul className="mt-2 border-t border-line-strong">{activeTables.map((table) => <TableRow key={table.id} table={table} onEdit={() => setEditing(table)} onDeactivate={() => setDeactivating(table)} onReactivate={() => reactivate(table)} />)}</ul> : <p className="border-t border-line py-5 text-small text-ink-muted">No active tables.</p>}
            </section>
            {inactiveTables.length > 0 && (
              <section aria-labelledby="inactive-tables-heading" className="mt-12">
                <h2 id="inactive-tables-heading" className="font-display text-title text-ink">Inactive tables</h2>
                <ul className="mt-2 border-t border-line-strong">{inactiveTables.map((table) => <TableRow key={table.id} table={table} onEdit={() => setEditing(table)} onDeactivate={() => setDeactivating(table)} onReactivate={() => reactivate(table)} />)}</ul>
              </section>
            )}
          </>
        ) : <p role="status" className="mt-8 border-y border-line py-8 text-small text-ink-muted">No tables have been added. Add active tables before accepting bookings.</p>
      )}
      {editing && <TableFormDialog key={editing.id ?? 'new'} table={editing.mode === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setNotice(editing.mode === 'new' ? 'Table added.' : `${editing.label} updated.`); refresh() }} />}
      {deactivating && <DeactivateDialog table={deactivating} onClose={() => setDeactivating(null)} onDeactivated={() => { setNotice(`${deactivating.label} was deactivated.`); refresh() }} />}
    </>
  )
}
