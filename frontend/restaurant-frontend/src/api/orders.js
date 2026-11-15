import { api } from './client.js'

/** Server-computed prices and totals for a basket. The only source of totals in the UI. */
export function fetchQuote(basket, signal) {
  return api.post('/orders/quote/', basket, { signal })
}

/**
 * Places an order. Only ids, quantities, notes and choices are sent: the
 * server works out every price. The idempotency key makes a repeated submit
 * return the same order instead of creating a second one.
 */
export function placeOrder(order, idempotencyKey) {
  return api.post('/orders/', order, { headers: { 'Idempotency-Key': idempotencyKey } })
}

export function fetchOrder(id, signal) {
  return api.get(`/orders/${id}/`, { signal })
}

/** One page of the signed-in user's orders, newest first: {count, next, previous, results}. */
export function fetchOrders(page, signal) {
  return api.get('/orders/', { params: { page }, signal })
}

/** Asks the server to cancel. It refuses (409) once the order has moved on. Returns the order. */
export function cancelOrder(id) {
  return api.post(`/orders/${id}/cancel/`)
}
