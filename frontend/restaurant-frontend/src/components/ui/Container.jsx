/** Page-width wrapper with the shared gutter. */
export function Container({ as: Tag = 'div', className = '', children, ...rest }) {
  return (
    <Tag className={`mx-auto w-full max-w-page px-gutter ${className}`} {...rest}>
      {children}
    </Tag>
  )
}
