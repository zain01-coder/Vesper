import { useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { passwordReset } from '../api/passwordReset.js'
import { AuthLayout } from '../components/auth/AuthLayout.jsx'
import { FormMessage } from '../components/form/FormMessage.jsx'
import { PasswordField } from '../components/form/PasswordField.jsx'
import { useFormSubmit } from '../components/form/useFormSubmit.js'
import { Button } from '../components/ui/Button.jsx'
import { AUTH_COPY } from '../content/placeholderCopy.js'

function validate({ new_password, confirm_password }) {
  const errors = {}
  if (!new_password) errors.new_password = 'Choose a new password.'
  else if (new_password.length < 8) errors.new_password = 'Use at least 8 characters.'
  else if (/^\d+$/.test(new_password)) errors.new_password = 'Use letters as well as numbers.'
  if (!confirm_password) errors.confirm_password = 'Enter your new password again.'
  else if (confirm_password !== new_password) errors.confirm_password = 'The passwords do not match.'
  return errors
}

export default function ResetPassword() {
  const copy = AUTH_COPY.resetPassword
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const uid = searchParams.get('uid')
  const token = searchParams.get('token')
  const hasResetLink = Boolean(uid && token)
  const { formRef, onSubmit, fieldErrors, formError, status, submitting } = useFormSubmit({
    validate,
    submit: ({ new_password }) => passwordReset.confirm({ uid, token, new_password }),
  })

  useEffect(() => {
    if (status === 'success' && hasResetLink) navigate('/reset-password', { replace: true })
  }, [status, hasResetLink, navigate])

  return (
    <AuthLayout
      eyebrow={copy.eyebrow}
      title={copy.title}
      intro={copy.intro}
      visualLine={copy.visualLine}
      switchTo={{ prompt: 'Return to your account', action: 'Log in', to: '/login' }}
    >
      {!hasResetLink && status !== 'success' ? (
        <div className="flex flex-col gap-5">
          <FormMessage>This password reset link is missing, invalid or has expired.</FormMessage>
          <Link to="/forgot-password" className="inline-flex min-h-touch items-center font-semibold text-ink underline underline-offset-4 hover:text-signal">
            Request a new reset link
          </Link>
        </div>
      ) : (
        <form ref={formRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
          {formError && <FormMessage>{formError}</FormMessage>}
          {status === 'success' && (
            <FormMessage tone="success">Your password has been reset. You can now sign in with your new password.</FormMessage>
          )}
          {status !== 'success' && (
            <>
              <PasswordField
                label="New password"
                name="new_password"
                autoComplete="new-password"
                required
                hint="At least 8 characters, and not only numbers."
                error={fieldErrors.new_password}
                disabled={submitting}
              />
              <PasswordField
                label="Confirm new password"
                name="confirm_password"
                autoComplete="new-password"
                required
                error={fieldErrors.confirm_password}
                disabled={submitting}
              />
              <Button type="submit" disabled={submitting} aria-busy={submitting} className="w-full">
                {submitting ? 'Updating password…' : 'Set new password'}
              </Button>
            </>
          )}
          {status === 'success' && (
            <Button type="button" onClick={() => navigate('/login', { replace: true })} className="w-full">
              Go to log in
            </Button>
          )}
        </form>
      )}
    </AuthLayout>
  )
}
