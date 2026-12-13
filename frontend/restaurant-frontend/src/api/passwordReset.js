import { api } from './client.js'

export const passwordReset = {
  request: (email) => api.post('/auth/password-reset/', { email }, { auth: false }),
  confirm: (payload) => api.post('/auth/password-reset/confirm/', payload, { auth: false }),
}
