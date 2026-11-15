import { Navigate, Outlet, useLocation } from 'react-router'

import { useAuth } from '../../auth/useAuth.js'
import { Container } from '../ui/Container.jsx'

/**
 * Layout route for pages that need a signed-in user. Signed-out visitors go to
 * the login page, which sends them back here afterwards. This only decides what
 * the UI shows: the API enforces access on every request.
 */
export function RequireAuth() {
  const { status, signedOutAt } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <Container className="pt-nav">
        <div role="status" className="py-section">
          <span className="sr-only">Checking your session</span>
          <div className="skeleton h-10 w-2/5" />
          <div className="skeleton mt-6 h-5 w-3/5" />
        </div>
      </Container>
    )
  }

  if (status === 'anonymous') {
    // Logging out from a protected page goes Home, not back to a login form.
    if (signedOutAt === location.pathname) return <Navigate to="/" replace />
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <Outlet />
}
