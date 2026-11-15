import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'

import { session } from '../../auth/session.js'
import { Footer } from './Footer.jsx'
import { NavBar } from './NavBar.jsx'

/** Scrolls to the hash target, or to the top, whenever the route changes. */
function useScrollOnNavigate() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null
    if (target) target.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, hash])
  // A logout only redirects the page it happened on (see RequireAuth).
  useEffect(() => session.acknowledgeSignOut(), [pathname])
}

export function AppShell() {
  useScrollOnNavigate()
  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#main"
        className="fixed top-2 left-2 z-(--z-skip-link) -translate-y-24 rounded-control bg-signal px-4 py-3 text-small font-semibold text-signal-ink focus-visible:translate-y-0"
      >
        Skip to content
      </a>
      <NavBar />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
