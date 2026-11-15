import { MAX_QUANTITY, MIN_QUANTITY } from '../../cart/cartStore.js'

const STEP =
  'inline-flex size-touch items-center justify-center text-item font-semibold text-ink ' +
  'transition-[background-color,scale] duration-(--duration-micro) ease-state hover:bg-surface-2 ' +
  'active:scale-(--scale-press) disabled:pointer-events-none disabled:text-ink-faint'

/** Minus, quantity, plus. To take a dish out entirely, use Remove. */
export function QuantityStepper({ name, quantity, onChange }) {
  return (
    <div
      role="group"
      aria-label={`Quantity of ${name}`}
      className="inline-flex items-center rounded-control border border-line-strong"
    >
      <button
        type="button"
        className={`${STEP} rounded-l-control`}
        aria-label={`One less ${name}`}
        disabled={quantity <= MIN_QUANTITY}
        onClick={() => onChange(quantity - 1)}
      >
        &minus;
      </button>
      <output aria-live="polite" className="min-w-10 text-center text-body font-semibold text-ink tabular-nums">
        {quantity}
      </output>
      <button
        type="button"
        className={`${STEP} rounded-r-control`}
        aria-label={`One more ${name}`}
        disabled={quantity >= MAX_QUANTITY}
        onClick={() => onChange(quantity + 1)}
      >
        +
      </button>
    </div>
  )
}
