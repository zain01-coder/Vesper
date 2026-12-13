/*
 * The one auth module. It owns the session: who is signed in, the tokens, and
 * how they are refreshed. Nothing else in the app reads or writes tokens.
 *
 * TOKEN STORAGE
 * - Access token (15 minutes): memory only. It is gone when the tab reloads.
 * - Refresh token (7 days): localStorage, so a reload or a new tab stays
 *   signed in. Trade-off: any script running on this origin (an XSS bug or a
 *   compromised dependency) could read it and mint access tokens until it expires.
 * - Safer option: the backend sets the refresh token in an httpOnly, Secure,
 *   SameSite cookie, so JavaScript can never read it. That is a backend auth
 *   change (plus CSRF protection on the refresh call) and has not been made.
 * - Logging out only forgets the tokens in this browser. The backend has no
 *   revoke endpoint yet, so a copied refresh token stays valid until it expires.
 */

import { ApiError, api, setAuthHandlers } from '../api/client.js'

const REFRESH_KEY = 'vesper:refresh-token'

let accessToken = null
let memoryRefreshToken = null // fallback when storage is blocked
let refreshing = null // the in-flight refresh, shared by every caller
let state = { status: 'loading', user: null }
const listeners = new Set()

function setState(next) {
  state = next
  listeners.forEach((listener) => listener())
}

function readRefreshToken() {
  try {
    return window.localStorage.getItem(REFRESH_KEY) ?? memoryRefreshToken
  } catch {
    return memoryRefreshToken
  }
}

function writeRefreshToken(token) {
  memoryRefreshToken = token
  try {
    if (token) window.localStorage.setItem(REFRESH_KEY, token)
    else window.localStorage.removeItem(REFRESH_KEY)
  } catch {
    // Storage is blocked: the session lasts until this tab reloads.
  }
}

/**
 * `signedOutAt` is the path the user was on when they chose to log out. If that
 * page is protected, RequireAuth sends them Home instead of to a login form.
 */
function clearSession({ signedOutAt = null } = {}) {
  accessToken = null
  writeRefreshToken(null)
  setState({ status: 'anonymous', user: null, signedOutAt })
}

/**
 * Exchanges the refresh token for a new access token. Concurrent callers share
 * one request. Resolves to the new token, or null when there is no session.
 * A rejected refresh token signs the user out; a network failure does not.
 */
function refreshAccessToken() {
  if (refreshing) return refreshing
  const refresh = readRefreshToken()
  if (!refresh) return Promise.resolve(null)

  refreshing = api
    .post('/auth/token/refresh/', { refresh }, { auth: false })
    .then((tokens) => {
      accessToken = tokens.access
      if (tokens.refresh) writeRefreshToken(tokens.refresh)
      return accessToken
    })
    .catch((error) => {
      accessToken = null
      const rejected = error instanceof ApiError && [400, 401].includes(error.status)
      if (rejected) clearSession()
      return null
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

async function getAccessToken() {
  if (refreshing) await refreshing
  return accessToken
}

async function loadUser() {
  const user = await api.get('/auth/me/')
  setState({ status: 'authenticated', user })
  return user
}

async function refreshUser() {
  if (state.status !== 'authenticated') return null
  return loadUser()
}

/** On page load: turn a stored refresh token back into a signed-in session. */
async function restore() {
  const token = await refreshAccessToken()
  if (!token) {
    if (state.status === 'loading') setState({ status: 'anonymous', user: null })
    return
  }
  try {
    await loadUser()
  } catch {
    if (state.status === 'loading') setState({ status: 'anonymous', user: null })
  }
}

async function login({ username, password }) {
  const tokens = await api.post('/auth/login/', { username, password }, { auth: false })
  accessToken = tokens.access
  writeRefreshToken(tokens.refresh)
  return loadUser()
}

/** Creates the account, then signs straight in with the same credentials. */
async function register(fields) {
  await api.post('/auth/register/', fields, { auth: false })
  return login(fields)
}

function logout() {
  clearSession({ signedOutAt: window.location.pathname })
}

/** Called once the app has moved on from the page the user logged out on. */
function acknowledgeSignOut() {
  if (state.signedOutAt) setState({ ...state, signedOutAt: null })
}

setAuthHandlers({ getAccessToken, refreshAccessToken })

// Signing out in one tab signs out the others.
window.addEventListener('storage', (event) => {
  if (event.key === REFRESH_KEY && event.newValue === null && state.status === 'authenticated') {
    memoryRefreshToken = null
    accessToken = null
    setState({ status: 'anonymous', user: null })
  }
})

restore()

export const session = {
  login,
  register,
  logout,
  refreshUser,
  acknowledgeSignOut,
  getState: () => state,
  subscribe(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}
