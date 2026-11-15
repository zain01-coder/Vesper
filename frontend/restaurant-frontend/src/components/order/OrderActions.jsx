import { useEffect, useRef, useState } from 'react'

import { cancelOrder } from '../../api/orders.js'
import { CONTACT, ORDER_COPY } from '../../content/placeholderCopy.js'
import { FormMessage } from '../form/FormMessage.jsx'
import { Button } from '../ui/Button.jsx'

/**
 * "Get help" and "Cancel order" for one order.
 *
 * Cancel is offered only while the server says `can_cancel`, asks for
 * confirmation in place (no modal), and goes through the API. If the kitchen
 * accepted the order in the meantime the server refuses, and we say so.
 */
export function OrderActions({ order, onCancelled, onStale }) {
  const [helpOpen, setHelpOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const keepRef = useRef(null)

  // Move focus into the confirmation, on the safe choice.
  useEffect(() => {
    if (confirming) keepRef.current?.focus()
  }, [confirming])

  async function cancel() {
    setSubmitting(true)
    setError(null)
    try {
      onCancelled(await cancelOrder(order.id))
    } catch (cause) {
      const tooLate = cause.status === 409 || cause.status === 403
      setError(tooLate ? ORDER_COPY.cancelTooLate : cause.message)
      setConfirming(false)
      if (tooLate) onStale()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section aria-label="Order actions" className="mt-6">
      {error && (
        <div className="mb-4">
          <FormMessage tone="error">{error}</FormMessage>
        </div>
      )}

      {confirming ? (
        <div role="group" aria-labelledby="cancel-title" className="swap-in rounded-control border border-line-strong p-5">
          <p id="cancel-title" className="text-item font-semibold text-ink">
            {ORDER_COPY.cancelTitle}
          </p>
          <p className="mt-1 text-small text-ink-muted">{ORDER_COPY.cancelBody}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button ref={keepRef} variant="ghost" disabled={submitting} onClick={() => setConfirming(false)}>
              {ORDER_COPY.cancelKeep}
            </Button>
            <Button
              variant="danger"
              disabled={submitting}
              aria-busy={submitting}
              onClick={cancel}
            >
              {submitting ? ORDER_COPY.cancelling : ORDER_COPY.cancelConfirm}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          <Button
            variant="ghost"
            aria-expanded={helpOpen}
            aria-controls="order-help"
            onClick={() => setHelpOpen((value) => !value)}
          >
            {ORDER_COPY.helpAction}
          </Button>
          {order.can_cancel && (
            <Button variant="danger" onClick={() => setConfirming(true)}>
              {ORDER_COPY.cancelAction}
            </Button>
          )}
        </div>
      )}

      {helpOpen && !confirming && (
        <div id="order-help" className="swap-in mt-4 border-t border-line pt-4">
          <p className="text-item font-semibold text-ink">{ORDER_COPY.helpTitle}</p>
          <p className="mt-1 text-small text-ink-muted">{ORDER_COPY.helpBody}</p>
          <dl className="mt-3 text-small">
            <div className="flex items-baseline justify-between gap-4 py-1">
              <dt className="text-ink-muted">Order number</dt>
              <dd className="text-ink tabular-nums">{order.id}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-ink-muted">Phone</dt>
              <dd>
                <a
                  href={CONTACT.phoneHref}
                  className="inline-flex min-h-touch items-center font-semibold text-ink underline underline-offset-4 tabular-nums"
                >
                  {CONTACT.phoneDisplay}
                </a>
              </dd>
            </div>
          </dl>
          {order.is_active && !order.can_cancel && (
            <p className="mt-2 text-small text-ink-muted">{ORDER_COPY.cancelUnavailable}</p>
          )}
        </div>
      )}
    </section>
  )
}
