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

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD_LENGTH = 8 // mirrors the server's validator; the server decides

function validate({ username, email, password }) {
  const errors = {}
  if (!username.trim()) errors.username = 'Choose a username.'
  else if (username.includes('@')) errors.username = 'Use a username, not an email address.'
  if (!email.trim()) errors.email = 'Enter your email address.'
  else if (!EMAIL.test(email.trim())) errors.email = 'Enter a valid email address.'
  if (!password) errors.password = 'Choose a password.'
  else if (password.length < MIN_PASSWORD_LENGTH)
    errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`
  return errors
}

export default function Register() {
  const copy = AUTH_COPY.register
  const { status: authStatus, register } = useAuth()
  const { destination, state } = useAfterAuth()
  const { formRef, onSubmit, fieldErrors, formError, submitting } = useFormSubmit({
    validate,
    submit: (values) =>
      register({
        username: values.username.trim(),
        email: values.email.trim(),
        password: values.password,
        first_name: values.first_name.trim(),
        last_name: values.last_name.trim(),
      }),
  })

  if (authStatus === 'authenticated') return <Navigate to={destination} replace />

  return (
    <AuthLayout
      eyebrow={copy.eyebrow}
      title={copy.title}
      intro={copy.intro}
      visualLine={copy.visualLine}
      photo={copy.photo}
      switchTo={{ prompt: copy.switchPrompt, action: copy.switchAction, to: '/login', state }}
    >
      <form ref={formRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        {formError && <FormMessage>{formError}</FormMessage>}
        <div className="grid gap-6 sm:grid-cols-2 sm:gap-4">
          <Field
            label="First name"
            name="first_name"
            autoComplete="given-name"
            optional
            error={fieldErrors.first_name}
          />
          <Field
            label="Last name"
            name="last_name"
            autoComplete="family-name"
            optional
            error={fieldErrors.last_name}
          />
        </div>
        <Field
          label="Username"
          name="username"
          // Not "username": browsers would prefill a saved login (often an email) here.
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          required
          error={fieldErrors.username}
        />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          error={fieldErrors.email}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="new-password"
          required
          hint={`At least ${MIN_PASSWORD_LENGTH} characters, and not only numbers.`}
          error={fieldErrors.password}
        />
        <Button type="submit" disabled={submitting} aria-busy={submitting} className="w-full">
          {submitting ? copy.submitting : copy.submit}
        </Button>
      </form>
    </AuthLayout>
  )
}
