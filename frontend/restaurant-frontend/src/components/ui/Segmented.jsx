/**
 * A single choice from a few options, built on real radio inputs so it works
 * with arrow keys and screen readers. `options` is [{ value, label }].
 */
export function Segmented({ legend, name, options, value, onChange, className = '' }) {
  return (
    <fieldset className={className}>
      <legend className="mb-3 text-small font-semibold text-ink">{legend}</legend>
      <div className="inline-flex max-w-full flex-wrap gap-1 rounded-control border border-line-strong p-1">
        {options.map((option) => (
          <label
            key={option.value}
            className="inline-flex min-h-touch cursor-pointer items-center rounded-frame px-4 text-small font-medium text-ink-muted transition-colors duration-(--duration-micro) ease-state hover:text-ink has-checked:bg-ink has-checked:font-semibold has-checked:text-base has-focus-visible:outline-(length:--focus-ring) has-focus-visible:outline-offset-2 has-focus-visible:outline-signal"
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
