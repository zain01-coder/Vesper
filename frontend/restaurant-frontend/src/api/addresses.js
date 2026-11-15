import { api } from './client.js'

/** The signed-in user's saved addresses. */
export function fetchAddresses(signal) {
  return api.getAllPages('/auth/addresses/', { signal })
}

export function createAddress(address) {
  return api.post('/auth/addresses/', address)
}
