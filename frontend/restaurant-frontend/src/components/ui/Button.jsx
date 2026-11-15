import { Link } from 'react-router'

const BASE =
  'inline-flex min-h-touch items-center justify-center rounded-control px-6 text-body font-semibold ' +
  'transition-[background-color,border-color,color,scale,translate] duration-(--duration-micro) ease-state ' +
  'active:translate-y-px active:scale-(--scale-press) disabled:pointer-events-none disabled:opacity-50'

const VARIANTS = {
  primary: 'bg-signal text-signal-ink hover:bg-signal-hover',
  ghost: 'border border-line-strong text-ink hover:border-ink hover:bg-surface-2',
  // A destructive choice. Always paired with wording that says what it does.
  danger: 'border border-danger text-danger hover:bg-surface-2',
}

/** Renders a router link when `to` is given, otherwise a button. */
export function Button({ variant = 'primary', to, className = '', children, ...rest }) {
  const classes = `${BASE} ${VARIANTS[variant]} ${className}`
  if (to) {
    return (
      <Link to={to} className={classes} {...rest}>
        {children}
      </Link>
    )
  }
  return (
    <button type="button" className={classes} {...rest}>
      {children}
    </button>
  )
}
