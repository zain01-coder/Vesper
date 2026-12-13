import { api } from './client.js'

export const adminReservations = {
  day: (params, signal) => api.getAllPages('/reservations/staff/day/', { params, signal }),
  createPhone: (data) => api.post('/reservations/staff/phone/', data),
  changeStatus: (id, status) => api.post(`/reservations/staff/${id}/status/`, { status }),
  tableOptions: (id, signal) => api.get(`/reservations/staff/${id}/table-options/`, { signal }),
  reassignTable: (id, table) => api.post(`/reservations/staff/${id}/table/`, { table }),
  tables: (signal) => api.getAllPages('/reservations/tables/', { signal }),
  createTable: (data) => api.post('/reservations/tables/', data),
  updateTable: (id, data) => api.patch(`/reservations/tables/${id}/`, data),
  deactivateTable: (id, data = {}) => api.patch(`/reservations/tables/${id}/`, { ...data, is_active: false }),
  bookingRules: (signal) => api.get('/settings/booking-rules/', { signal }),
  updateBookingRules: (data) => api.put('/settings/booking-rules/', data),
}
