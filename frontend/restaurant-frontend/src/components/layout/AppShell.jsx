import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router'

import { session } from '../../auth/session.js'
import { Footer } from './Footer.jsx'
import { EmailVerificationBanner } from './EmailVerificationBanner.jsx'
import { SiteHeader } from './SiteHeader.jsx'
import { SiteNotice } from './SiteNotice.jsx'
import { api } from '../../api/client.js'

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
  const [acceptingOrders, setAcceptingOrders] = useState(null)
  const forceTestNotices = import.meta.env.DEV && new URLSearchParams(window.location.search).get('notices') === 'forced'
  useEffect(() => { let active = true; api.get('/settings/').then((data) => { if (active) setAcceptingOrders(data.is_accepting_orders) }).catch(() => {}); return () => { active = false } }, [])
  useScrollOnNavigate()

  const notices = forceTestNotices
    ? [
      <EmailVerificationBanner key="email-verification" force />,
      <SiteNotice key="restaurant-closed" tone="warning" message="We are currently closed and cannot accept new orders." />,
    ]
    : [
      <EmailVerificationBanner key="email-verification" />,
      acceptingOrders === false && <SiteNotice key="restaurant-closed" tone="warning" message="We are currently closed and cannot accept new orders." />,
    ]

  return (
    <div id="top" className="flex min-h-svh flex-col">
      <a
        href="#main"
        className="fixed top-2 left-2 z-(--z-dialog) -translate-y-24 rounded-control bg-signal px-4 py-3 text-small font-semibold text-signal-ink focus-visible:translate-y-0"
      >
        Skip to content
      </a>
      <SiteHeader notices={notices} />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
