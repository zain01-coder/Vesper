import { useSyncExternalStore } from 'react'

import { session } from './session.js'

/**
 * The current session: `status` is 'loading' (restoring on page load),
 * 'authenticated' or 'anonymous'. `user` comes from the server, including the role.
 */
export function useAuth() {
  const { status, user, signedOutAt } = useSyncExternalStore(session.subscribe, session.getState)
  return {
    status,
    user,
    signedOutAt: signedOutAt ?? null,
    login: session.login,
    register: session.register,
    logout: session.logout,
    refreshUser: session.refreshUser,
  }
}
