import { NavBar } from './NavBar.jsx'

export function SiteHeader({ notices = [] }) {
  const visibleNotices = notices.filter(Boolean)
  return (
    <>
      {visibleNotices.length > 0 && (
        <section aria-label="Site notices" className="w-full">
          {visibleNotices}
        </section>
      )}
      <NavBar />
    </>
  )
}
