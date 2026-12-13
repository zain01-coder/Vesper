import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'

import { fetchAddresses } from '../api/addresses.js'
import {
  cancelReservation,
  createReservation,
  fetchReservationAvailability,
  fetchReservations,
} from '../api/reservations.js'
import { useAuth } from '../auth/useAuth.js'
import { Button } from '../components/ui/Button.jsx'
import { Container } from '../components/ui/Container.jsx'
import { QueryError } from '../components/ui/QueryError.jsx'
import { Segmented } from '../components/ui/Segmented.jsx'
import { Surface } from '../components/ui/Surface.jsx'
import { useQuery } from '../hooks/useQuery.js'
import '../styles/reservations.css'

const KARACHI = 'Asia/Karachi'
const DATE_PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: KARACHI,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
const RESERVATION_DATE = new Intl.DateTimeFormat('en-PK', {
  timeZone: KARACHI,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const RESERVATION_TIME = new Intl.DateTimeFormat('en-PK', {
  timeZone: KARACHI,
  hour: 'numeric',
  minute: '2-digit',
})

const STEPS = ['Guests', 'Date', 'Time', 'Details']

function todayInKarachi() {
  const parts = Object.fromEntries(DATE_PARTS.formatToParts(new Date()).map(({ type, value }) => [type, value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}

function reservationDateTime(value) {
  const date = new Date(value)
  return {
    date: RESERVATION_DATE.format(date),
    time: RESERVATION_TIME.format(date),
  }
}

function StepHeading({ number, title, detail }) {
  return (
    <div>
      <p className="label text-ink-faint">Step {number} of {STEPS.length}</p>
      <h2 id={`reservation-step-${Number(number) - 1}`} tabIndex={-1} className="mt-3 font-display text-title text-ink outline-none sm:text-heading">
        {title}
      </h2>
      {detail && <p className="mt-3 max-w-prose text-body text-ink-muted">{detail}</p>}
    </div>
  )
}

function Stepper({ value, onChange }) {
  return (
    <div className="mt-10 flex w-fit items-center border-y border-line-strong">
      <button
        type="button"
        className="min-h-touch min-w-touch border-r border-line-strong text-title text-ink transition-colors duration-(--duration-micro) hover:bg-surface-2 disabled:text-ink-faint"
        aria-label="Remove one guest"
        disabled={value <= 1}
        onClick={() => onChange(Math.max(1, value - 1))}
      >
        −
      </button>
      <output className="min-w-32 px-6 text-center text-item font-semibold tabular-nums text-ink" aria-live="polite">
        {value} {value === 1 ? 'guest' : 'guests'}
      </output>
      <button
        type="button"
        className="min-h-touch min-w-touch border-l border-line-strong text-title text-ink transition-colors duration-(--duration-micro) hover:bg-surface-2"
        aria-label="Add one guest"
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  )
}

function AvailabilityStep({ date, partySize, selected, onSelect }) {
  const loader = useCallback(
    (signal) => fetchReservationAvailability({ date, partySize }, signal),
    [date, partySize],
  )
  const { status, data, error, retry } = useQuery(loader)
  const options = useMemo(
    () => (data?.slots ?? []).map((slot) => ({ value: slot, label: RESERVATION_TIME.format(new Date(slot)) })),
    [data],
  )

  if (status === 'loading') {
    return (
      <div role="status" className="mt-8 border-y border-line py-6">
        <span className="sr-only">Checking available times</span>
        <p className="text-small text-ink-muted">Checking the floor for a table…</p>
        <div className="skeleton mt-4 h-10 w-2/3" />
      </div>
    )
  }
  if (status === 'error') {
    return <div className="mt-8"><QueryError title="Available times could not be loaded." error={error} onRetry={retry} /></div>
  }
  if (options.length === 0) {
    return (
      <p role="status" className="mt-8 border-y border-line py-6 text-body text-ink-muted">
        No times are available for this party on that date. Go back and choose another date.
      </p>
    )
  }

  return (
    <div className="mt-8">
      <p className="mb-3 text-small text-ink-muted">Times shown in Pakistan Standard Time.</p>
      <Segmented
        legend="Available start times"
        name="reservation-time"
        options={options}
        value={selected}
        onChange={onSelect}
      />
    </div>
  )
}

function BookingTicket({ reservation, onReservationChange }) {
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const dateTime = reservationDateTime(reservation.starts_at)

  async function cancel() {
    setCancelling(true)
    setCancelError('')
    try {
      const updated = await cancelReservation(reservation.id)
      onReservationChange(updated)
      setConfirmCancel(false)
    } catch (error) {
      setCancelError(error.message)
    } finally {
      setCancelling(false)
    }
  }

  return (
    <div className="swap-in">
      <p className="label text-ink-muted">{reservation.status === 'cancelled' ? 'Reservation update' : 'Your table is held'}</p>
      <h1 className="mt-3 font-display text-heading text-ink">{reservation.status === 'cancelled' ? 'Your booking is cancelled.' : "We'll see you then."}</h1>
      <p className="mt-4 max-w-prose text-body text-ink-muted">
        Keep this reservation ticket for your details. You can find it again in My reservations.
      </p>

      <article aria-label="Reservation confirmation ticket" className="reservation-ticket mt-10 max-w-2xl p-5 sm:p-8">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-paper-rule pb-5">
          <div>
            <p className="label text-paper-muted">VESPER · TABLE SERVICE</p>
            <h2 className="mt-3 font-display text-title text-paper-ink">{reservation.status === 'cancelled' ? 'Cancelled reservation' : 'Reservation'}</h2>
          </div>
          <p className="text-small font-semibold tabular-nums text-paper-ink">REF {String(reservation.id).padStart(6, '0')}</p>
        </header>
        <dl className="grid gap-x-8 gap-y-5 py-6 sm:grid-cols-2">
          <div>
            <dt className="label text-paper-muted">Date</dt>
            <dd className="mt-2 text-body font-semibold text-paper-ink">{dateTime.date}</dd>
          </div>
          <div>
            <dt className="label text-paper-muted">Time · PKT</dt>
            <dd className="mt-2 text-body font-semibold tabular-nums text-paper-ink">{dateTime.time}</dd>
          </div>
          <div>
            <dt className="label text-paper-muted">Party</dt>
            <dd className="mt-2 text-body font-semibold tabular-nums text-paper-ink">{reservation.party_size} {reservation.party_size === 1 ? 'guest' : 'guests'}</dd>
          </div>
          <div>
            <dt className="label text-paper-muted">Table</dt>
            <dd className="mt-2 text-body font-semibold text-paper-ink">{reservation.table_label}</dd>
          </div>
        </dl>
        <footer className="border-t border-paper-rule pt-5">
          <p className="text-small text-paper-muted">{reservation.contact_name} · {reservation.contact_phone}</p>
          <p className="mt-2 text-micro text-paper-muted">Please arrive on time. The restaurant will confirm any special requests directly.</p>
        </footer>
      </article>

      {reservation.status === 'cancelled' ? (
        <p role="status" className="mt-6 text-body font-semibold text-ink">This reservation has been cancelled.</p>
      ) : reservation.can_cancel ? (
        <div className="mt-7">
          {cancelError && <p role="alert" className="mb-3 text-small text-danger">{cancelError}</p>}
          {confirmCancel ? (
            <div className="flex flex-wrap items-center gap-3" aria-live="polite">
              <p className="w-full text-small text-ink-muted">Cancel this reservation?</p>
              <Button variant="danger" disabled={cancelling} onClick={cancel}>
                {cancelling ? 'Cancelling…' : 'Yes, cancel'}
              </Button>
              <Button variant="ghost" disabled={cancelling} onClick={() => setConfirmCancel(false)}>
                Keep reservation
              </Button>
            </div>
          ) : (
            <Button variant="ghost" onClick={() => setConfirmCancel(true)}>Cancel reservation</Button>
          )}
        </div>
      ) : reservation.status !== 'cancelled' ? (
        <p className="mt-6 max-w-xl text-small text-ink-faint">The online cancellation cut-off has passed. Please call the restaurant for help.</p>
      ) : null}

      <div className="mt-8 flex flex-wrap gap-3">
        <Button to="/reservations">My reservations</Button>
        <Button to="/" variant="ghost">Back to VESPER</Button>
      </div>
    </div>
  )
}

export default function Reservations() {
  const { user } = useAuth()
  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState(1)
  const [partySize, setPartySize] = useState(2)
  const [date, setDate] = useState(todayInKarachi)
  const [selectedSlot, setSelectedSlot] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [details, setDetails] = useState({
    contact_name: [user?.first_name, user?.last_name].filter(Boolean).join(' ') || user?.username || '',
    contact_phone: '',
    notes: '',
  })
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [slotTaken, setSlotTaken] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const [reservation, setReservation] = useState(null)

  useEffect(() => {
    if (user?.role !== 'customer') return undefined
    const controller = new AbortController()
    fetchAddresses(controller.signal).then((addresses) => {
      const preferred = addresses.find((address) => address.is_default) ?? addresses[0]
      if (preferred?.phone) {
        setDetails((current) => ({ ...current, contact_phone: current.contact_phone || preferred.phone }))
      }
    }).catch(() => {
      // Address book data is an optional prefill; the customer can enter a number below.
    })
    return () => controller.abort()
  }, [user?.role])

  useEffect(() => {
    if (step === 4) return
    document.getElementById(`reservation-step-${step}`)?.focus()
  }, [step])

  if (user?.role !== 'customer') {
    return (
      <Container className="min-h-svh pb-section">
        <div className="mx-auto max-w-3xl pt-12 md:pt-20">
          <p className="label text-ink-muted">Customer reservations</p>
          <h1 className="mt-4 font-display text-heading text-ink">This booking page is for customer accounts.</h1>
          <Button to="/" className="mt-8">Back to VESPER</Button>
        </div>
      </Container>
    )
  }

  function moveTo(next) {
    setDirection(next >= step ? 1 : -1)
    setStep(next)
  }

  function updateDetails(event) {
    const { name, value } = event.target
    setDetails((current) => ({ ...current, [name]: value }))
    setFieldErrors((current) => ({ ...current, [name]: '' }))
  }

  function validateDetails() {
    const errors = {}
    if (!details.contact_name.trim()) errors.contact_name = 'Enter the name for this reservation.'
    if (!/^\+?[0-9][0-9 -]{6,18}$/.test(details.contact_phone.trim())) {
      errors.contact_phone = 'Enter a phone number we can reach you on.'
    }
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  async function submitReservation(event) {
    event.preventDefault()
    if (submittingRef.current || !validateDetails()) return
    submittingRef.current = true
    setSubmitting(true)
    setFormError('')
    setSlotTaken(false)
    try {
      const created = await createReservation({
        starts_at: selectedSlot,
        party_size: partySize,
        contact_name: details.contact_name.trim(),
        contact_phone: details.contact_phone.trim(),
        notes: details.notes.trim(),
      })
      setReservation(created)
      moveTo(4)
    } catch (error) {
      if (error.status === 409) {
        setSlotTaken(true)
        setSelectedSlot('')
        setRefreshKey((value) => value + 1)
        moveTo(2)
      } else {
        setFormError(error.fields?.contact_phone?.[0] || error.fields?.starts_at?.[0] || error.message)
      }
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  if (reservation) {
    return (
      <Container className="min-h-svh pb-section">
        <div className="mx-auto max-w-3xl pt-12 md:pt-20">
          <BookingTicket reservation={reservation} onReservationChange={setReservation} />
        </div>
      </Container>
    )
  }

  return (
    <Container className="min-h-svh pb-section">
      <div className="mx-auto max-w-3xl pt-12 md:pt-20">
        <header className="max-w-prose">
          <p className="label text-ink-muted">Reservations · Lahore</p>
          <h1 className="mt-4 font-display text-heading text-ink">A table for your evening.</h1>
          <p className="mt-4 text-lead text-ink-muted">Choose a time and we’ll find the table. All times are shown in Pakistan Standard Time.</p>
        </header>

        <nav aria-label="Reservation steps" className="mt-10 border-y border-line py-3">
          <ol className="grid grid-cols-4 gap-2">
            {STEPS.map((label, index) => (
              <li key={label} aria-current={index === step ? 'step' : undefined}>
                <button
                  type="button"
                  disabled={index >= step}
                  onClick={() => moveTo(index)}
                  className="flex min-h-touch w-full items-center gap-2 text-left text-micro text-ink-faint disabled:cursor-default aria-[current=step]:text-ink"
                >
                  <span className="tabular-nums">0{index + 1}</span>
                  <span className="hidden sm:inline">{label}</span>
                  <span className="sr-only sm:hidden">{label}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-10 min-h-80 max-w-2xl">
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.section
              key={step}
              custom={direction}
              initial={{ opacity: 0, x: direction * 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -12 }}
              transition={{ duration: 0.22, ease: 'easeInOut' }}
              aria-labelledby={`reservation-step-${step}`}
            >
              {step === 0 && (
                <>
                  <StepHeading number="1" title="How many are joining?" detail="We’ll use your party size to check tables that fit." />
                  <Stepper value={partySize} onChange={setPartySize} />
                  <div className="mt-10 flex flex-wrap gap-3">
                    <Button onClick={() => moveTo(1)}>Choose a date</Button>
                    <Button to="/" variant="ghost">Back</Button>
                  </div>
                </>
              )}

              {step === 1 && (
                <>
                  <StepHeading number="2" title="Choose your date." detail="The server will check the restaurant’s hours and booking window." />
                  <div className="mt-8 max-w-sm">
                    <label htmlFor="reservation-date" className="mb-2 block text-small font-semibold text-ink">Reservation date</label>
                    <input
                      id="reservation-date"
                      type="date"
                      required
                      value={date}
                      min={todayInKarachi()}
                      onChange={(event) => { setDate(event.target.value); setSelectedSlot('') }}
                      className="min-h-touch w-full rounded-control border border-line-strong bg-surface-1 px-4 text-body text-ink focus-visible:outline-signal"
                    />
                  </div>
                  <div className="mt-10 flex flex-wrap gap-3">
                    <Button onClick={() => moveTo(2)} disabled={!date}>See available times</Button>
                    <Button variant="ghost" onClick={() => moveTo(0)}>Back</Button>
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <StepHeading number="3" title="Pick a time." detail={`${RESERVATION_DATE.format(new Date(`${date}T12:00:00+05:00`))} · ${partySize} ${partySize === 1 ? 'guest' : 'guests'}`} />
                  {slotTaken && <p role="alert" className="mt-6 border-l-2 border-danger pl-4 text-body text-ink">That time was just taken. Choose another available time.</p>}
                  <AvailabilityStep
                    key={`${date}-${partySize}-${refreshKey}`}
                    date={date}
                    partySize={partySize}
                    selected={selectedSlot}
                    onSelect={setSelectedSlot}
                  />
                  <div className="mt-10 flex flex-wrap gap-3">
                    <Button onClick={() => moveTo(3)} disabled={!selectedSlot}>Add contact details</Button>
                    <Button variant="ghost" onClick={() => moveTo(1)}>Back</Button>
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <StepHeading number="4" title="Who should we expect?" detail="We’ll use these details if we need to reach you about the booking." />
                  {slotTaken && <p role="alert" className="mt-6 text-body text-danger">That time was just taken. Please choose another slot.</p>}
                  {formError && <p role="alert" className="mt-6 text-body text-danger">{formError}</p>}
                  <form className="mt-8 grid max-w-xl gap-5" onSubmit={submitReservation} noValidate>
                    <div>
                      <label htmlFor="contact_name" className="mb-2 block text-small font-semibold text-ink">Name</label>
                      <input id="contact_name" name="contact_name" autoComplete="name" required value={details.contact_name} onChange={updateDetails} aria-invalid={Boolean(fieldErrors.contact_name)} aria-describedby={fieldErrors.contact_name ? 'contact-name-error' : undefined} className="min-h-touch w-full rounded-control border border-line-strong bg-surface-1 px-4 text-body text-ink focus-visible:outline-signal" />
                      {fieldErrors.contact_name && <p id="contact-name-error" className="mt-2 text-small text-danger">{fieldErrors.contact_name}</p>}
                    </div>
                    <div>
                      <label htmlFor="contact_phone" className="mb-2 block text-small font-semibold text-ink">Phone</label>
                      <input id="contact_phone" name="contact_phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={20} value={details.contact_phone} onChange={updateDetails} aria-invalid={Boolean(fieldErrors.contact_phone)} aria-describedby={fieldErrors.contact_phone ? 'contact-phone-error' : 'contact-phone-hint'} className="min-h-touch w-full rounded-control border border-line-strong bg-surface-1 px-4 text-body text-ink focus-visible:outline-signal" />
                      {fieldErrors.contact_phone ? <p id="contact-phone-error" className="mt-2 text-small text-danger">{fieldErrors.contact_phone}</p> : <p id="contact-phone-hint" className="mt-2 text-small text-ink-faint">Use a number with country code if you’re visiting from abroad.</p>}
                    </div>
                    <div>
                      <label htmlFor="reservation-notes" className="mb-2 block text-small font-semibold text-ink">Notes <span className="font-normal text-ink-faint">(optional)</span></label>
                      <textarea id="reservation-notes" name="notes" rows="3" maxLength={500} value={details.notes} onChange={updateDetails} className="w-full rounded-control border border-line-strong bg-surface-1 px-4 py-3 text-body text-ink focus-visible:outline-signal" />
                    </div>
                    <div className="border-y border-line py-4 text-small text-ink-muted">
                      <p><span className="text-ink">{partySize} {partySize === 1 ? 'guest' : 'guests'}</span> · {RESERVATION_DATE.format(new Date(`${date}T12:00:00+05:00`))}</p>
                      <p className="mt-1">{RESERVATION_TIME.format(new Date(selectedSlot))} · Pakistan Standard Time</p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <Button type="submit" disabled={submitting} aria-busy={submitting}>
                        {submitting ? 'Holding your table…' : 'Confirm reservation'}
                      </Button>
                      <Button variant="ghost" disabled={submitting} onClick={() => moveTo(2)}>Back to times</Button>
                    </div>
                  </form>
                </>
              )}
            </motion.section>
          </AnimatePresence>
        </div>

        <p className="mt-12 border-t border-line pt-5 text-small text-ink-faint">
          Your table is assigned by the restaurant system after you confirm. Need to change plans? See the cancellation cut-off in your confirmation.
        </p>
      </div>
    </Container>
  )
}

function ReservationRow({ reservation, onUpdated }) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const when = reservationDateTime(reservation.starts_at)

  async function cancel() {
    setBusy(true)
    setError('')
    try {
      onUpdated(await cancelReservation(reservation.id))
      setAsking(false)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="grid gap-3 border-b border-line py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div>
        <p className="text-item font-semibold text-ink">{when.date}</p>
        <p className="mt-1 text-small text-ink-muted tabular-nums">{when.time} PKT · {reservation.party_size} {reservation.party_size === 1 ? 'guest' : 'guests'} · Table {reservation.table_label}</p>
        <p className="mt-2 inline-flex items-center gap-2 text-small text-ink-muted">
          <span className="h-2 w-2 rounded-pill border border-ink-faint" aria-hidden="true" />
          {reservation.status_label}
        </p>
        {error && <p role="alert" className="mt-2 text-small text-danger">{error}</p>}
        {asking && <p className="mt-2 text-small text-ink-muted">Cancel this reservation? The slot will become available again.</p>}
      </div>
      <div className="flex flex-wrap gap-2 sm:justify-end">
        {reservation.can_cancel && (asking ? (
          <>
            <Button variant="danger" disabled={busy} onClick={cancel}>{busy ? 'Cancelling…' : 'Confirm cancel'}</Button>
            <Button variant="ghost" disabled={busy} onClick={() => setAsking(false)}>Keep it</Button>
          </>
        ) : <Button variant="ghost" onClick={() => setAsking(true)}>Cancel</Button>)}
      </div>
    </li>
  )
}

export function MyReservations() {
  const { user } = useAuth()
  const loader = useCallback(
    (signal) => user?.role === 'customer' ? fetchReservations(signal) : Promise.resolve([]),
    [user?.role],
  )
  const { status, data, error, retry } = useQuery(loader)
  const [updates, setUpdates] = useState({})
  const [now] = useState(() => Date.now())
  const reservations = (data ?? []).map((item) => updates[item.id] ?? item)

  if (user?.role !== 'customer') {
    return (
      <Container className="min-h-svh pb-section">
        <div className="mx-auto max-w-3xl pt-12 md:pt-20">
          <p className="label text-ink-muted">Customer reservations</p>
          <h1 className="mt-4 font-display text-heading text-ink">This page is for customer accounts.</h1>
          <Button to="/" className="mt-8">Back to VESPER</Button>
        </div>
      </Container>
    )
  }

  if (status === 'loading') {
    return (
      <Container className="min-h-svh pb-section">
        <div className="mx-auto max-w-3xl pt-12 md:pt-20" role="status">
          <span className="sr-only">Loading your reservations</span>
          <div className="skeleton h-10 w-2/3" />
          <div className="skeleton mt-8 h-24 w-full" />
          <div className="skeleton mt-4 h-24 w-full" />
        </div>
      </Container>
    )
  }
  if (status === 'error') {
    return <Container className="min-h-svh pb-section"><div className="mx-auto max-w-3xl pt-12"><QueryError title="Your reservations could not be loaded." error={error} onRetry={retry} /></div></Container>
  }

  const upcoming = reservations.filter((item) => new Date(item.starts_at).getTime() >= now)
  const past = reservations.filter((item) => new Date(item.starts_at).getTime() < now)
  const updateReservation = (updated) => setUpdates((current) => ({ ...current, [updated.id]: updated }))

  return (
    <Container className="min-h-svh pb-section">
      <div className="mx-auto max-w-3xl pt-12 md:pt-20">
        <header className="flex flex-wrap items-end justify-between gap-5 border-b border-line pb-8">
          <div>
            <p className="label text-ink-muted">Your account</p>
            <h1 className="mt-3 font-display text-heading text-ink">My reservations</h1>
          </div>
          <Button to="/reservations/new">Book a table</Button>
        </header>

        {reservations.length === 0 ? (
          <Surface className="mt-8 p-6">
            <h2 className="font-display text-title text-ink">No reservations yet.</h2>
            <p className="mt-2 text-small text-ink-muted">Your confirmed tables will appear here.</p>
            <Button to="/reservations/new" className="mt-5">Make a reservation</Button>
          </Surface>
        ) : (
          <>
            <section aria-labelledby="upcoming-reservations" className="mt-10">
              <h2 id="upcoming-reservations" className="font-display text-title text-ink">Upcoming</h2>
              {upcoming.length ? (
                <ul className="mt-3 border-t border-line">
                  {upcoming.map((item) => <ReservationRow key={item.id} reservation={item} onUpdated={updateReservation} />)}
                </ul>
              ) : <p className="mt-3 border-t border-line py-5 text-small text-ink-faint">Nothing booked for a future date.</p>}
            </section>
            <section aria-labelledby="past-reservations" className="mt-12">
              <h2 id="past-reservations" className="font-display text-title text-ink">Past</h2>
              {past.length ? (
                <ul className="mt-3 border-t border-line">
                  {past.map((item) => <ReservationRow key={item.id} reservation={item} onUpdated={updateReservation} />)}
                </ul>
              ) : <p className="mt-3 border-t border-line py-5 text-small text-ink-faint">Past reservations will be listed here.</p>}
            </section>
          </>
        )}
        <Link to="/account" className="mt-8 inline-flex min-h-touch items-center text-small text-ink-muted underline underline-offset-4 hover:text-ink">Back to account</Link>
      </div>
    </Container>
  )
}
