import { Button } from './Button.jsx'
import { Surface } from './Surface.jsx'

/** Error state for a data view, with a way to try again. */
export function QueryError({ title, error, onRetry }) {
  return (
    <Surface role="alert" className="p-6">
      <p className="label text-danger">Something went wrong</p>
      <p className="mt-2 text-item font-semibold text-ink">{title}</p>
      <p className="mt-1 text-small text-ink-muted">{error?.message}</p>
      <Button variant="ghost" onClick={onRetry} className="mt-5">
        Try again
      </Button>
    </Surface>
  )
}
