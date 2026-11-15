import { AnimatePresence, motion } from 'motion/react'

import { MAX_NOTE_LENGTH } from '../cart/cartStore.js'
import { useCart } from '../cart/useCart.js'
import { useQuote } from '../cart/useQuote.js'
import { FreeDeliveryProgress } from '../components/cart/FreeDeliveryProgress.jsx'
import { OrderTotals } from '../components/cart/OrderTotals.jsx'
import { QuantityStepper } from '../components/cart/QuantityStepper.jsx'
import { Field } from '../components/form/Field.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Container } from '../components/ui/Container.jsx'
import { QueryError } from '../components/ui/QueryError.jsx'
import { Segmented } from '../components/ui/Segmented.jsx'
import { Surface } from '../components/ui/Surface.jsx'
import { CART_COPY, ORDER_TYPE_OPTIONS } from '../content/placeholderCopy.js'
import { formatPrice } from '../lib/format.js'

// Product-tier motion: a removed row fades out and its siblings close the gap.
const ROW_EXIT = { opacity: 0, transition: { duration: 0.16 } }
const ROW_LAYOUT = { duration: 0.22, ease: [0.65, 0, 0.35, 1] }

const TEXT_BUTTON =
  'inline-flex min-h-touch items-center rounded-control px-2 text-small font-semibold text-ink-muted underline underline-offset-4 ' +
  'transition-colors duration-(--duration-micro) ease-state hover:text-ink'

function CartLine({ line, priced, missing, onQuantity, onNote, onRemove }) {
  const name = priced?.name ?? (missing ? CART_COPY.missingName : CART_COPY.loadingName)
  const unavailable = priced && !priced.is_available

  return (
    <motion.li layout exit={ROW_EXIT} transition={ROW_LAYOUT} className="border-b border-line bg-base py-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className={`text-item font-semibold ${unavailable || missing ? 'text-ink-faint' : 'text-ink'}`}>
          {name}
        </h2>
        {priced && !unavailable && (
          <p className="text-item text-ink tabular-nums">{formatPrice(priced.line_total)}</p>
        )}
      </div>

      {priced && !unavailable && (
        <p className="mt-1 text-small text-ink-muted tabular-nums">{formatPrice(priced.unit_price)} each</p>
      )}
      {(unavailable || missing) && (
        <p role="status" className="mt-2 text-small text-danger">
          {missing ? CART_COPY.missing : CART_COPY.unavailable}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
        {!missing && !unavailable && (
          <QuantityStepper name={name} quantity={line.quantity} onChange={onQuantity} />
        )}
        <button type="button" className={TEXT_BUTTON} aria-label={`Remove ${name} from cart`} onClick={onRemove}>
          Remove
        </button>
      </div>

      {!missing && !unavailable && (
        <Field
          className="mt-4 max-w-md"
          label="Note for the kitchen"
          optional
          maxLength={MAX_NOTE_LENGTH}
          value={line.note}
          onChange={(event) => onNote(event.target.value)}
        />
      )}
    </motion.li>
  )
}

function CartSkeleton({ rows }) {
  return (
    <div role="status">
      <span className="sr-only">Loading your cart</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="border-b border-line py-6">
          <div className="flex gap-4">
            <div className="skeleton h-6 w-2/5" />
            <div className="skeleton ml-auto h-6 w-20" />
          </div>
          <div className="skeleton mt-4 h-11 w-36" />
        </div>
      ))}
    </div>
  )
}

function blockedReason(quote) {
  if (!quote.is_accepting_orders) return CART_COPY.closed
  if (quote.unavailable_items.length > 0 || quote.missing_items.length > 0) return CART_COPY.fixFirst
  return null
}

export default function Cart() {
  const { lines, orderType, count, setQuantity, setNote, remove, setOrderType } = useCart()
  const { status, quote, error, stale, retry } = useQuote({ lines, orderType })

  if (lines.length === 0) {
    return (
      <Container className="swap-in min-h-svh pt-nav pb-section">
        <h1 className="pt-12 font-display text-heading text-ink md:pt-20">{CART_COPY.heading}</h1>
        <Surface className="mt-8 max-w-xl p-6">
          <p className="text-item font-semibold text-ink">{CART_COPY.emptyTitle}</p>
          <p className="mt-1 text-small text-ink-muted">{CART_COPY.emptyBody}</p>
          <Button to="/menu" className="mt-6">
            {CART_COPY.emptyAction}
          </Button>
        </Surface>
      </Container>
    )
  }

  const pricedById = new Map((quote?.lines ?? []).map((line) => [line.menu_item, line]))
  const missing = new Set(quote?.missing_items ?? [])
  const blocked = quote ? blockedReason(quote) : null

  return (
    <Container className="swap-in min-h-svh pt-nav pb-section">
      <header className="pt-12 pb-8 md:pt-20">
        <h1 className="font-display text-heading text-ink">{CART_COPY.heading}</h1>
        <p className="mt-3 text-lead text-ink-muted">
          {count} {count === 1 ? 'dish' : 'dishes'}
        </p>
      </header>

      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-12">
        <div className="lg:col-[1/8]">
          {status === 'loading' && <CartSkeleton rows={lines.length} />}
          {status === 'error' && (
            <QueryError title="Your cart could not be priced." error={error} onRetry={retry} />
          )}
          {status === 'success' && (
            <ul className="relative border-t border-line">
              <AnimatePresence mode="popLayout" initial={false}>
                {lines.map((line) => (
                  <CartLine
                    key={line.id}
                    line={line}
                    priced={pricedById.get(line.id)}
                    missing={missing.has(line.id)}
                    onQuantity={(quantity) => setQuantity(line.id, quantity)}
                    onNote={(note) => setNote(line.id, note)}
                    onRemove={() => remove(line.id)}
                  />
                ))}
              </AnimatePresence>
            </ul>
          )}
          <Button to="/menu" variant="ghost" className="mt-8">
            {CART_COPY.addMore}
          </Button>
        </div>

        <aside aria-label="Order summary" className="lg:col-[8/13]">
          <Surface className="p-6 lg:sticky lg:top-28">
            <Segmented
              legend="How would you like it?"
              name="order-type"
              options={ORDER_TYPE_OPTIONS}
              value={orderType}
              onChange={setOrderType}
            />
            <div className="mt-6 border-t border-line pt-5">
              {status === 'loading' && (
                <div role="status">
                  <span className="sr-only">Working out your total</span>
                  <div className="skeleton h-5 w-full" />
                  <div className="skeleton mt-3 h-5 w-full" />
                  <div className="skeleton mt-3 h-7 w-full" />
                </div>
              )}
              {status === 'error' && <p className="text-small text-ink-muted">{CART_COPY.noTotals}</p>}
              {status === 'success' && (
                <>
                  <FreeDeliveryProgress quote={quote} />
                  <div className={quote.free_delivery_progress === null ? '' : 'mt-5'}>
                    <OrderTotals totals={quote} showDelivery={orderType === 'delivery'} stale={stale} />
                  </div>
                </>
              )}
            </div>

            {blocked && (
              <p role="status" className="mt-5 text-small text-danger">
                {blocked}
              </p>
            )}
            {quote?.can_order ? (
              <Button to="/checkout" className="mt-6 w-full">
                {CART_COPY.checkout}
              </Button>
            ) : (
              <Button disabled className="mt-6 w-full">
                {CART_COPY.checkout}
              </Button>
            )}
            <p className="mt-3 text-small text-ink-faint">{CART_COPY.payment}</p>
          </Surface>
        </aside>
      </div>
    </Container>
  )
}
