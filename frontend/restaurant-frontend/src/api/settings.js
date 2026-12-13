import { api } from './client.js'

export function fetchPublicSettings(signal) {
  return api.get('/settings/', { signal, auth: false })
}
