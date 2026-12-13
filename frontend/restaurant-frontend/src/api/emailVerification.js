import { api } from './client.js'

export const emailVerification = {
  confirm: (payload) => api.post('/auth/email-verification/confirm/', payload, { auth: false }),
  resend: () => api.post('/auth/email-verification/resend/', {}),
}
