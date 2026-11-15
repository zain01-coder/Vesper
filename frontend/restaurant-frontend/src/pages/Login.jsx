import { Navigate } from 'react-router'

import { useAuth } from '../auth/useAuth.js'
import { AuthLayout } from '../components/auth/AuthLayout.jsx'
import { useAfterAuth } from '../components/auth/useAfterAuth.js'
import { Field } from '../components/form/Field.jsx'
import { FormMessage } from '../components/form/FormMessage.jsx'
import { PasswordField } from '../components/form/PasswordField.jsx'
import { useFormSubmit } from '../components/form/useFormSubmit.js'
import { Button } from '../components/ui/Button.jsx'
import { AUTH_COPY } from '../content/placeholderCopy.js'

function validate({ username, password }) {
  const errors = {}
  if (!username.trim()) errors.username = 'Enter your username.'
  if (!password) errors.password = 'Enter your password.'
  return errors
}

export default function Login() {
  const copy = AUTH_COPY.login
  const { status: authStatus, login } = useAuth()
  const { destination, state, hasReturnTo } = useAfterAuth()
  const { formRef, onSubmit, fieldErrors, formError, submitting } = useFormSubmit({
    validate,
    submit: ({ username, password }) => login({ username: username.trim(), password }),
  })

  // Signed in (just now, or already): continue to where the user was heading.
  if (authStatus === 'authenticated') return <Navigate to={destination} replace />

  return (
    <AuthLayout
      eyebrow={copy.eyebrow}
      title={copy.title}
      intro={hasReturnTo ? copy.introReturnTo : copy.intro}
      visualLine={copy.visualLine}
      switchTo={{ prompt: copy.switchPrompt, action: copy.switchAction, to: '/register', state }}
    >
      <form ref={formRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        {formError && <FormMessage>{formError}</FormMessage>}
        <Field
          label="Username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          error={fieldErrors.username}
        />
        <div>
          <PasswordField
            label="Password"
            name="password"
            autoComplete="current-password"
            required
            error={fieldErrors.password}
          />
          {/* Not built yet: shown as a disabled link so nobody expects it to work. */}
          <p className="mt-3 text-small text-ink-faint">
            <a role="link" aria-disabled="true" className="cursor-not-allowed underline underline-offset-4">
              Forgot password?
            </a>{' '}
            Coming later.
          </p>
        </div>
        <Button type="submit" disabled={submitting} aria-busy={submitting} className="w-full">
          {submitting ? copy.submitting : copy.submit}
        </Button>
      </form>
    </AuthLayout>
  )
}
