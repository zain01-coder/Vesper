import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { emailVerification } from '../api/emailVerification.js'
import { useAuth } from '../auth/useAuth.js'
import { AuthLayout } from '../components/auth/AuthLayout.jsx'
import { Button } from '../components/ui/Button.jsx'

export default function VerifyEmail() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { refreshUser } = useAuth()
  const uid = params.get('uid')
  const token = params.get('token')
  const request = useRef(null)
  const [result, setResult] = useState(uid && token ? 'loading' : 'missing')

  useEffect(() => {
    if (!uid || !token) return
    if (!request.current) request.current = emailVerification.confirm({ uid, token })
    let active = true
    request.current.then(async () => {
      await refreshUser?.().catch(() => {})
      if (active) {
        setResult('success')
        navigate('/verify-email', { replace: true })
      }
    }).catch(() => { if (active) setResult('invalid') })
    return () => { active = false }
  }, [uid, token, refreshUser, navigate])

  const content = result === 'loading'
    ? <p role="status" className="text-small text-ink-muted">Checking your verification link…</p>
    : result === 'success'
      ? <><p role="status" className="text-small text-ink">Your email address is verified. You can continue using VESPER.</p><Button to="/account" className="mt-6">Go to your account</Button></>
      : <><p role="alert" className="text-small text-ink-muted">{result === 'missing' ? 'This link is incomplete.' : 'This verification link is invalid or has expired.'} Sign in to request a fresh verification email from your account.</p><Link to="/login" className="mt-6 inline-flex min-h-touch items-center font-semibold text-ink underline underline-offset-4">Go to sign in</Link></>

  return <AuthLayout eyebrow="Account security" title="Verify your email" intro="A quick confirmation helps protect your VESPER account." visualLine="A thoughtful welcome, from the first visit." switchTo={{ prompt: 'Need an account?', action: 'Create one', to: '/register' }}>{content}</AuthLayout>
}
