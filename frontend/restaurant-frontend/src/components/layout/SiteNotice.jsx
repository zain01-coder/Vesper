import { Link } from 'react-router'

const TONES = {
  info: 'bg-surface-1',
  warning: 'bg-surface-2',
  error: 'bg-surface-3',
}

export function SiteNotice({ tone = 'info', message, actions = [], onDismiss }) {
  return (
    <div role="status" data-tone={tone} className={`site-notice w-full border-b border-line ${TONES[tone] ?? TONES.info}`}>
      <div className="mx-auto flex min-h-touch max-w-page flex-wrap items-center justify-between gap-x-6 gap-y-1 px-gutter py-1 max-sm:flex-col max-sm:items-start max-sm:justify-center max-sm:gap-1">
        <p className="min-w-0 text-small text-ink">{message}</p>
        {(actions.length > 0 || onDismiss) && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 max-sm:w-full">
            {actions.map((action) => {
              const className = 'inline-flex min-h-touch items-center text-small font-semibold text-ink underline underline-offset-4 hover:text-signal focus-visible:text-signal disabled:opacity-60'
              if (action.to) return <Link key={action.label} to={action.to} className={className}>{action.label}</Link>
              if (action.href) return <a key={action.label} href={action.href} className={className}>{action.label}</a>
              return <button key={action.label} type="button" disabled={action.disabled} onClick={action.onClick} className={className}>{action.label}</button>
            })}
            {onDismiss && <button type="button" onClick={onDismiss} className="inline-flex min-h-touch items-center text-small text-ink-muted underline underline-offset-4">Dismiss</button>}
          </div>
        )}
      </div>
    </div>
  )
}
