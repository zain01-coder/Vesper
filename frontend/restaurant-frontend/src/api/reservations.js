import { api } from './client.js'

export function fetchReservationAvailability({ date, partySize }, signal) {
  return api.get('/reservations/availability/', {
    params: { date, party_size: partySize },
    signal,
  })
}

export function createReservation(reservation) {
  return api.post('/reservations/', reservation)
}

export function fetchReservations(signal) {
  return api.getAllPages('/reservations/', { signal })
}

export function cancelReservation(id) {
  return api.post(`/reservations/${id}/cancel/`)
}
