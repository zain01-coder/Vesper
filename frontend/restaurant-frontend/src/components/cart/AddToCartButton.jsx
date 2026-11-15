import { useEffect, useState } from 'react'

import { useCart } from '../../cart/useCart.js'
import { MAX_QUANTITY } from '../../cart/cartStore.js'

const CONFIRM_MS = 1600

const BASE =
  'inline-flex min-h-touch shrink-0 items-center justify-center rounded-control border px-4 text-small font-semibold ' +
  'transition-[background-color,border-color,color,scale] duration-(--duration-micro) ease-state ' +
  'active:scale-(--scale-press) disabled:pointer-events-none disabled:opacity-50'

/**
 * Adds one of a dish to the cart. Feedback is a press, then the label reads
 * "Added" for a moment and settles on how many are in the cart. The change is
 * also announced to screen readers. No celebration.
 *
 * The button comes first and the count appears beside it, so the button never
 * moves under the cursor. `align="end"` right-aligns the pair.
 */
export function AddToCartButton({ item, align = 'start', className = '' }) {
  const { add, quantityOf } = useCart()
  const [confirming, setConfirming] = useState(false)
  const inCart = quantityOf(item.id)
  const full = inCart >= MAX_QUANTITY

  useEffect(() => {
    if (!confirming) return undefined
    const timer = window.setTimeout(() => setConfirming(false), CONFIRM_MS)
    return () => window.clearTimeout(timer)
  }, [confirming, inCart])

  let label = 'Add'
  if (confirming) label = 'Added'
  else if (inCart > 0) label = `Add another`

  return (
    <span
      className={`flex items-center gap-3 ${align === 'end' ? 'flex-row-reverse' : ''} ${className}`}
    >
      <button
        type="button"
        disabled={full}
        onClick={() => {
          add(item.id)
          setConfirming(true)
        }}
        aria-label={`Add ${item.name} to cart`}
        className={`${BASE} ${
          confirming
            ? 'border-ink bg-ink text-base'
            : 'border-line-strong text-ink hover:border-ink hover:bg-surface-2'
        }`}
      >
        {full ? 'Limit reached' : label}
      </button>
      {inCart > 0 && (
        <span key={inCart} className="swap-in text-small text-ink-muted tabular-nums">
          {inCart} in cart
        </span>
      )}
      <span role="status" className="sr-only">
        {confirming ? `${item.name} added. ${inCart} in cart.` : ''}
      </span>
    </span>
  )
}
