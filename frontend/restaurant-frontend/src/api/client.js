/*
 * The one API client. Every network call in the app goes through `api`.
 * Components never call fetch directly; they use the endpoint modules in this
 * folder (for example ./menu.js), which use this client.
 */

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api').replace(
  /\/+$/,
  '',
)

const MAX_PAGES = 50

/*
 * The auth module (src/auth/session.js) registers itself here, so this client
 * can attach the access token and refresh it without importing the session.
 */
let authHandlers = null

export function setAuthHandlers(handlers) {
  authHandlers = handlers
}

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'error', fields = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

function buildUrl(path, params) {
  const url = new URL(/^https?:\/\//.test(path) ? path : `${BASE_URL}${path}`)
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value)
  }
  return url
}

/**
 * uth: false sends the request without a token and never tries to refresh
 * (used by the login, register and refresh calls themselves).
 */
async function request(path, { method = 'GET', params, body, signal, headers, auth = true, rawBody = false, responseType = 'json' } = {}) {
  const useAuth = auth && authHandlers !== null
  const send = (token) =>
    fetch(buildUrl(path, params), {
      method,
      signal,
      headers: {
        Accept: 'application/json',
        ...(body === undefined || rawBody ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : rawBody ? body : JSON.stringify(body),
    })

  let response
  try {
    const token = useAuth ? await authHandlers.getAccessToken() : null
    response = await send(token)
    if (response.status === 401 && token) {
      // The access token has expired: refresh once and retry. If the refresh
      // fails the session is already cleared, and the retry goes out signed-out.
      response = await send(await authHandlers.refreshAccessToken())
    }
  } catch (cause) {
    if (cause?.name === 'AbortError') throw cause
    throw new ApiError('We could not reach the kitchen. Check your connection and try again.', {
      code: 'network',
    })
  }

  if (response.status === 204) return null
  if (response.ok && responseType === 'blob') return response.blob()

  let payload = null
  try {
    payload = await response.json()
  } catch {
    // Non-JSON body: handled below.
  }

  if (!response.ok) {
    // The backend returns {"error": {"code", "message", "fields"?}} for every failure.
    const error = payload?.error
    throw new ApiError(error?.message ?? 'Something went wrong. Please try again.', {
      status: response.status,
      code: error?.code ?? 'error',
      fields: error?.fields ?? null,
    })
  }

  return payload
}

/** Follows the paginated `next` links and returns every result. */
async function getAllPages(path, { params, signal } = {}) {
  const results = []
  let page = await request(path, { params: { page_size: 100, ...params }, signal })
  for (let count = 1; ; count += 1) {
    results.push(...page.results)
    if (!page.next || count >= MAX_PAGES) return results
    page = await request(page.next, { signal })
  }
}

export const api = {
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
  upload: (path, body, options) => request(path, { ...options, method: 'POST', body, rawBody: true }),
  getAllPages,
  download: (path, options) => request(path, { ...options, responseType: 'blob' }),
}
