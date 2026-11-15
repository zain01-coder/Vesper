const TONES = {
  error: { role: 'alert', label: 'Problem', box: 'border-danger', text: 'text-danger' },
  success: { role: 'status', label: 'Done', box: 'border-line-strong', text: 'text-ink' },
}

/**
 * Form-level result. Errors are announced immediately (role="alert"), successes
 * politely (role="status"). The text label carries the meaning, not the colour.
 */
export function FormMessage({ tone = 'error', children }) {
  const { role, label, box, text } = TONES[tone]
  return (
    <div role={role} className={`swap-in rounded-control border bg-surface-1 px-4 py-3 ${box}`}>
      <p className={`label ${text}`}>{label}</p>
      <p className="mt-1 text-small text-ink">{children}</p>
    </div>
  )
}
