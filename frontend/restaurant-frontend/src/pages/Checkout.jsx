import { useId, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'

import { fetchAddresses } from '../api/addresses.js'
import { placeOrder } from '../api/orders.js'
import { useCart } from '../cart/useCart.js'
import { useQuote } from '../cart/useQuote.js'
import { OrderTotals } from '../components/cart/OrderTotals.jsx'
import { AddressForm } from '../components/checkout/AddressForm.jsx'
import { INPUT } from '../components/form/Field.jsx'
import { FormMessage } from '../components/form/FormMessage.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Container } from '../components/ui/Container.jsx'
import { QueryError } from '../components/ui/QueryError.jsx'
import { Segmented } from '../components/ui/Segmented.jsx'
import { Surface } from '../components/ui/Surface.jsx'
import { CHECKOUT_COPY, ORDER_TYPE_OPTIONS } from '../content/placeholderCopy.js'
import { useQuery } from '../hooks/useQuery.js'
import { formatPrice } from '../lib/format.js'

const MAX_NOTES_LENGTH = 500
const PAYMENT_METHOD = 'cash_on_delivery' // the only method the server accepts for now

function newIdempotencyKey() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function Section({ title, children }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="border-t border-line-strong py-8">
      <h2 id={id} className="font-display text-title text-ink">
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  )
}

const CHOICE =
  'flex cursor-pointer gap-4 rounded-control border border-line-strong p-4 transition-colors duration-(--duration-micro) ease-state ' +
  'hover:border-ink-faint has-checked:border-ink has-checked:bg-surface-1 ' +
  'has-focus-visible:outline-(length:--focus-ring) has-focus-visible:outline-offset-2 has-focus-visible:outline-signal'

/** A radio that draws its own dot, so "selected" is a shape as well as a colour. */
const RADIO =
  'mt-1 size-4 shrink-0 appearance-none rounded-pill border border-line-strong outline-none ' +
  'checked:border-[5px] checked:border-signal'

function AddressPicker({ addresses, selected, onSelect, error, errorId }) {
  return (
    <fieldset aria-describedby={error ? errorId : undefined}>
      <legend className="sr-only">Delivery address</legend>
      <div className="grid gap-3">
        {addresses.map((address) => (
          <label key={address.id} className={CHOICE}>
            <input
              type="radio"
              name="address"
              className={RADIO}
              checked={selected === address.id}
              onChange={() => onSelect(address.id)}
            />
            <span className="min-w-0">
              <span className="block text-body font-semibold text-ink">{address.label}</span>
              <span className="block text-small break-words text-ink-muted">
                {address.line1}, {address.area}, {address.city}
              </span>
              <span className="block text-small text-ink-muted">{address.phone}</span>
              {address.delivery_notes && (
                <span className="block text-small text-ink-faint">{address.delivery_notes}</span>
              )}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function DeliveryAddress({ query, addresses, selected, onSelect, onAdded, error, errorId }) {
  const { status, error: loadError, retry } = query
  const [adding, setAdding] = useState(false)

  if (status === 'loading') {
    return (
      <div role="status">
        <span className="sr-only">Loading your addresses</span>
        <div className="skeleton h-24 w-full" />
      </div>
    )
  }
  if (status === 'error') {
    return <QueryError title="Your addresses could not be loaded." error={loadError} onRetry={retry} />
  }

  const showForm = adding || addresses.length === 0

  return (
    <div className="grid gap-5">
      {addresses.length === 0 && <p className="text-small text-ink-muted">{CHECKOUT_COPY.noAddresses}</p>}
      {addresses.length > 0 && (
        <AddressPicker
          addresses={addresses}
          selected={selected}
          onSelect={onSelect}
          error={error}
          errorId={errorId}
        />
      )}
      {error && (
        <p id={errorId} className="swap-in text-small text-danger">
          {error}
        </p>
      )}
      {showForm ? (
        <Surface className="swap-in p-5">
          <h3 className="mb-5 text-item font-semibold text-ink">New address</h3>
          <AddressForm
            onSaved={(address) => {
              onAdded(address)
              setAdding(false)
            }}
            onCancel={addresses.length > 0 ? () => setAdding(false) : undefined}
          />
        </Surface>
      ) : (
        <div>
          <Button variant="ghost" onClick={() => setAdding(true)}>
            Add a new address
          </Button>
        </div>
      )}
    </div>
  )
}

export default function Checkout() {
  const { lines, orderType, setOrderType, clear } = useCart()
  const navigate = useNavigate()
  const addressQuery = useQuery(fetchAddresses)
  // Addresses saved during this visit, shown at once without reloading the list.
  const [added, setAdded] = useState([])
  const [chosenAddress, setChosenAddress] = useState(null)
  const [notes, setNotes] = useState('')
  const [submit, setSubmit] = useState({ status: 'idle', error: null, addressError: null })
  const [placed, setPlaced] = useState(false)
  const addressErrorId = useId()
  const notesId = useId()
  const addressRef = useRef(null)

  const isDelivery = orderType === 'delivery'
  const saved = addressQuery.data ?? []
  const addresses = [...saved, ...added.filter((a) => !saved.some((s) => s.id === a.id))]
  // Until the customer picks one, their default address is used.
  const address =
    chosenAddress ?? (addresses.find((item) => item.is_default) ?? addresses[0])?.id ?? null
  const { status, quote, error, stale, retry } = useQuote({
    lines,
    orderType,
    address: isDelivery ? address : null,
  })

  // One key per distinct order. A double click or a retry after a lost response
  // re-sends the same key, so the server returns the first order instead of a second.
  const signature = JSON.stringify([lines, orderType, isDelivery ? address : null, notes])
  const [idempotency, setIdempotency] = useState(() => ({ signature, key: newIdempotencyKey() }))
  if (idempotency.signature !== signature) setIdempotency({ signature, key: newIdempotencyKey() })
  const idempotencyKey = idempotency.key

  if (lines.length === 0 && !placed) return <Navigate to="/cart" replace />

  const submitting = submit.status === 'submitting'
  const canPlace = status === 'success' && quote.can_order && !stale && !submitting

  async function onPlaceOrder() {
    if (!canPlace) return
    if (isDelivery && address === null) {
      setSubmit({ status: 'error', error: null, addressError: CHECKOUT_COPY.addressRequired })
      addressRef.current?.querySelector('input, button')?.focus()
      return
    }
    setSubmit({ status: 'submitting', error: null, addressError: null })
    try {
      const order = await placeOrder(
        {
          items: lines.map((line) => ({ menu_item: line.id, quantity: line.quantity, note: line.note })),
          order_type: orderType,
          address: isDelivery ? address : null,
          payment_method: PAYMENT_METHOD,
          notes: notes.trim(),
        },
        idempotencyKey,
      )
      setPlaced(true)
      navigate(`/orders/${order.id}`, { replace: true, state: { justPlaced: true } })
      clear()
    } catch (failure) {
      setSubmit({
        status: 'error',
        error: failure.fields?.address ? null : failure.message,
        addressError: failure.fields?.address?.[0] ?? null,
      })
      retry() // prices or availability may have changed: show the current state
    }
  }

  let blocked = null
  if (status === 'success' && !quote.is_accepting_orders) blocked = CHECKOUT_COPY.closed
  else if (status === 'success' && !quote.can_order) blocked = CHECKOUT_COPY.fixFirst

  return (
    <Container className="swap-in min-h-svh pb-section">
      <header className="pt-12 pb-8 md:pt-20">
        <h1 className="font-display text-heading text-ink">{CHECKOUT_COPY.heading}</h1>
      </header>

      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-12">
        <div className="lg:col-[1/8]">
          <Section title="How would you like it?">
            <Segmented
              legend="Order type"
              name="order-type"
              options={ORDER_TYPE_OPTIONS}
              value={orderType}
              onChange={(value) => {
                setOrderType(value)
                setSubmit({ status: 'idle', error: null, addressError: null })
              }}
            />
          </Section>

          {isDelivery && (
            <Section title="Delivery address">
              <div ref={addressRef}>
                <DeliveryAddress
                  query={addressQuery}
                  addresses={addresses}
                  selected={address}
                  onSelect={(id) => {
                    setChosenAddress(id)
                    setSubmit((current) => ({ ...current, addressError: null }))
                  }}
                  onAdded={(item) => {
                    setAdded((list) => [...list, item])
                    setChosenAddress(item.id)
                    setSubmit((current) => ({ ...current, addressError: null }))
                  }}
                  error={submit.addressError}
                  errorId={addressErrorId}
                />
              </div>
            </Section>
          )}

          <Section title="Payment">
            <div className={`${CHOICE} cursor-default border-ink bg-surface-1`}>
              <span aria-hidden="true" className="mt-1 size-4 shrink-0 rounded-pill border-[5px] border-signal" />
              <span>
                <span className="block text-body font-semibold text-ink">{CHECKOUT_COPY.paymentTitle}</span>
                <span className="block text-small text-ink-muted">
                  {isDelivery ? CHECKOUT_COPY.paymentDelivery : CHECKOUT_COPY.paymentCollect}
                </span>
              </span>
            </div>
            <p className="mt-3 text-small text-ink-faint">{CHECKOUT_COPY.paymentLater}</p>
          </Section>

          <Section title="Anything we should know?">
            <label htmlFor={notesId} className="mb-2 flex items-baseline justify-between gap-3">
              <span className="text-small font-semibold text-ink">Order notes</span>
              <span className="text-micro text-ink-faint">Optional</span>
            </label>
            <textarea
              id={notesId}
              rows={3}
              maxLength={MAX_NOTES_LENGTH}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className={`${INPUT} py-3`}
            />
          </Section>
        </div>

        <aside aria-label="Order summary" className="lg:col-[8/13]">
          <Surface className="p-6 lg:sticky lg:top-28">
            <h2 className="font-display text-title text-ink">Your order</h2>
            <div className="mt-5">
              {status === 'loading' && (
                <div role="status">
                  <span className="sr-only">Working out your total</span>
                  <div className="skeleton h-5 w-full" />
                  <div className="skeleton mt-3 h-5 w-full" />
                  <div className="skeleton mt-3 h-7 w-full" />
                </div>
              )}
              {status === 'error' && (
                <QueryError title="Your order could not be priced." error={error} onRetry={retry} />
              )}
              {status === 'success' && (
                <>
                  <ul className="border-b border-line pb-3">
                    {quote.lines.map((line) => (
                      <li key={line.menu_item} className="flex items-baseline gap-3 py-2">
                        <span className="w-8 shrink-0 text-small text-ink-muted tabular-nums">
                          {line.quantity} &times;
                        </span>
                        <span className={`min-w-0 flex-1 text-small ${line.is_available ? 'text-ink' : 'text-ink-faint'}`}>
                          {line.name}
                          {!line.is_available && <span className="block text-danger">Sold out</span>}
                        </span>
                        {line.is_available && (
                          <span className="text-small text-ink tabular-nums">{formatPrice(line.line_total)}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3">
                    <OrderTotals totals={quote} showDelivery={isDelivery} stale={stale} />
                  </div>
                </>
              )}
            </div>

            {blocked && (
              <p role="status" className="mt-5 text-small text-danger">
                {blocked}
              </p>
            )}
            {submit.error && (
              <div className="mt-5">
                <FormMessage>{submit.error}</FormMessage>
                {submit.error.includes('Verify your email address') && <p className="mt-3 text-small text-ink-muted">Open <Link to="/account" className="font-semibold underline underline-offset-4">your account</Link> to request a verification email, then follow its link.</p>}
              </div>
            )}
            <Button
              className="mt-6 w-full"
              disabled={!canPlace}
              aria-busy={submitting}
              onClick={onPlaceOrder}
            >
              {submitting ? CHECKOUT_COPY.submitting : CHECKOUT_COPY.submit}
            </Button>
            <Button to="/cart" variant="ghost" className="mt-3 w-full">
              {CHECKOUT_COPY.back}
            </Button>
          </Surface>
        </aside>
      </div>
    </Container>
  )
}
