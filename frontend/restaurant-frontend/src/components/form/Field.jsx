import { useId } from 'react'

export const INPUT =
  'block min-h-12 w-full rounded-control border border-line-strong bg-surface-1 px-4 text-body text-ink ' +
  'transition-colors duration-(--duration-micro) ease-state placeholder:text-ink-faint ' +
  'hover:border-ink-faint aria-invalid:border-danger disabled:opacity-50'

/**
 * One labelled form control: label above, optional hint, inline error below.
 * The error and hint are tied to the input with aria-describedby, and
 * aria-invalid is set while there is an error.
 *
 * `children`, when given, is a function that receives the input props and
 * renders a custom control (see PasswordField). Otherwise an <input> is rendered.
 */
export function Field({ label, error, hint, optional = false, className = '', children, ...input }) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ')

  const inputProps = {
    id,
    className: INPUT,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy || undefined,
    ...input,
  }

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 flex items-baseline justify-between gap-3">
        <span className="text-small font-semibold text-ink">{label}</span>
        {optional && <span className="text-micro text-ink-faint">Optional</span>}
      </label>
      {children ? children(inputProps) : <input {...inputProps} />}
      {error && (
        <p id={errorId} className="swap-in mt-2 text-small text-danger">
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className="mt-2 text-small text-ink-faint">
          {hint}
        </p>
      )}
    </div>
  )
}
