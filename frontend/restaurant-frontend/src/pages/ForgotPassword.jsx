import { Link } from 'react-router'

import { passwordReset } from '../api/passwordReset.js'
import { AuthLayout } from '../components/auth/AuthLayout.jsx'
import { Field } from '../components/form/Field.jsx'
import { FormMessage } from '../components/form/FormMessage.jsx'
import { useFormSubmit } from '../components/form/useFormSubmit.js'
import { Button } from '../components/ui/Button.jsx'
import { AUTH_COPY } from '../content/placeholderCopy.js'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validate({ email }) {
  if (!email.trim()) return { email: 'Enter your email address.' }
  if (!EMAIL.test(email.trim())) return { email: 'Enter a valid email address.' }
  return {}
}

export default function ForgotPassword() {
  const copy = AUTH_COPY.forgotPassword
  const { formRef, onSubmit, fieldErrors, formError, status, submitting } = useFormSubmit({
    validate,
    submit: ({ email }) => passwordReset.request(email.trim()),
  })

  return (
    <AuthLayout
      eyebrow={copy.eyebrow}
      title={copy.title}
      intro={copy.intro}
      visualLine={copy.visualLine}
      switchTo={{ prompt: 'Remembered your password?', action: 'Log in', to: '/login' }}
    >
      <form ref={formRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        {formError && <FormMessage>{formError}</FormMessage>}
        {status === 'success' && (
          <FormMessage tone="success">
            If an account exists for that email, password reset instructions will be sent.
          </FormMessage>
        )}
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          required
          error={fieldErrors.email}
          disabled={submitting}
        />
        <Button type="submit" disabled={submitting} aria-busy={submitting} className="w-full">
          {submitting ? 'Sending link…' : 'Send reset link'}
        </Button>
        {status === 'success' && (
          <p className="text-small text-ink-muted">
            Check your inbox, then <Link to="/login" className="font-semibold text-ink underline underline-offset-4 hover:text-signal">return to log in</Link>.
          </p>
        )}
      </form>
    </AuthLayout>
  )
}
