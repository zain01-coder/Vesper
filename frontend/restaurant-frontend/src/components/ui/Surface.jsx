const LEVELS = {
  1: 'bg-surface-1',
  2: 'bg-surface-2',
  3: 'bg-surface-3',
}

/** A tonal layer: one step lighter than what it sits on, hairline edge, top highlight. */
export function Surface({ as: Tag = 'div', level = 1, className = '', children, ...rest }) {
  return (
    <Tag
      className={`rounded-frame border border-line shadow-[inset_0_1px_0_var(--color-highlight)] ${LEVELS[level]} ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  )
}
