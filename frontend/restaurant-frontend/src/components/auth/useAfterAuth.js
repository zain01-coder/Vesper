import { useLocation } from 'react-router'
import { useAuth } from '../../auth/useAuth.js'

/**
 * Where to send the user once they are signed in: the page they were heading
 * to when a protected route sent them here, or Home. `state` is passed along
 * between Login and Register so the destination survives switching forms.
 */
export function useAfterAuth() {
  const { state } = useLocation()
  const { user } = useAuth()
  const from = state?.from
  const staffHome = ['manager', 'admin'].includes(user?.role) ? '/admin/menu' : '/'
  const destination = from ? `${from.pathname}${from.search ?? ''}${from.hash ?? ''}` : staffHome
  return { destination, state, hasReturnTo: Boolean(from) }
}
