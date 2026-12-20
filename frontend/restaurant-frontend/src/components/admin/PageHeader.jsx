/** Title row for every staff page: title, optional one-line description, actions on the right. */
export function PageHeader({ title, description, children, id }) {
  return (
    <header className="operator-page-header">
      <div className="min-w-0">
        <h1 id={id} className="operator-page-title">{title}</h1>
        {description && <p className="operator-page-description">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </header>
  )
}
