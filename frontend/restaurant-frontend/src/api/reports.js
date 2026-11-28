import { api } from './client.js'

const query = (range, extra = {}) => ({ ...range, ...extra })

export const reports = {
  sales: (range, signal) => api.get('/reports/sales/', { params: query(range, { grouping: 'day' }), signal }),
  topItems: (range, metric, signal) => api.get('/reports/top-items/', { params: query(range, { metric }), signal }),
  breakdowns: (range, signal) => api.get('/reports/breakdowns/', { params: range, signal }),
  cancellations: (range, signal) => api.get('/reports/cancellations/', { params: query(range, { grouping: 'day' }), signal }),
  preparation: (range, signal) => api.get('/reports/preparation/', { params: range, signal }),
  exportOrders: (range) => api.download('/reports/orders.csv', { params: range }),
}
