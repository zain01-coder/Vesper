import { Navigate, Outlet } from 'react-router'
import { useAuth } from '../../auth/useAuth.js'
import { Container } from '../ui/Container.jsx'

export function AdminGuard() {
  const { status, user } = useAuth()
  if (status === 'loading') return <Container className="pt-nav"><p role="status">Checking staff access…</p></Container>
  if (status !== 'authenticated') return <Navigate to="/login" replace />
  if (!['manager', 'admin'].includes(user?.role)) return <Navigate to="/" replace />
  return <Outlet />
}
