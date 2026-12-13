import { useState } from 'react'

import { emailVerification } from '../../api/emailVerification.js'
import { useAuth } from '../../auth/useAuth.js'
import { SiteNotice } from './SiteNotice.jsx'

export function EmailVerificationBanner({ force = false }) {
  const { status, user } = useAuth()
  const [state, setState] = useState('idle')
  if (!force && (status !== 'authenticated' || user?.email_verified)) return null

  async function resend() {
    if (state === 'sending') return
    setState('sending')
    try {
      await emailVerification.resend()
      setState('sent')
    } catch (error) {
      setState(error.status === 429 ? 'limited' : 'error')
    }
  }

  const statusMessage = {
    sent: ' Verification email sent.',
    limited: ' Please wait before requesting another email.',
    error: ' We could not send the email. Try again shortly.',
  }[state] ?? ''

  return (
    <SiteNotice
      tone="info"
      message={`Verify your email to keep your account secure.${statusMessage}`}
      actions={force
        ? [{ label: 'View account', to: '/account' }]
        : [
          { label: 'View account', to: '/account' },
          { label: state === 'sending' ? 'Sending…' : 'Resend email', onClick: resend, disabled: state === 'sending' },
        ]}
    />
  )
}
