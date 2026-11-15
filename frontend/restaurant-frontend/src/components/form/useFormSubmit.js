import { useRef, useState } from 'react'

import { ApiError } from '../../api/client.js'

const first = (value) => (Array.isArray(value) ? value[0] : value)

/**
 * Shared submit behaviour for every form in the family:
 * - runs the client-side `validate(values)` first (returns { field: message })
 * - tracks submitting / success / failure
 * - maps the API's `fields` errors onto the matching inputs
 * - moves focus to the first invalid field
 *
 * `status` is 'idle' | 'submitting' | 'success' | 'error'.
 */
export function useFormSubmit({ validate, submit }) {
  const formRef = useRef(null)
  const [status, setStatus] = useState('idle')
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState(null)

  function focusFirstInvalid(errors) {
    const name = Object.keys(errors)[0]
    formRef.current?.elements.namedItem(name)?.focus()
  }

  async function onSubmit(event) {
    event.preventDefault()
    if (status === 'submitting') return
    const values = Object.fromEntries(new FormData(event.currentTarget))

    const invalid = validate?.(values) ?? {}
    setFormError(null)
    setFieldErrors(invalid)
    if (Object.keys(invalid).length > 0) {
      setStatus('error')
      focusFirstInvalid(invalid)
      return
    }

    setStatus('submitting')
    try {
      await submit(values)
      setStatus('success')
    } catch (error) {
      const { non_field_errors: general, ...fields } =
        error instanceof ApiError && error.fields ? error.fields : {}
      const mapped = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, first(v)]))
      setFieldErrors(mapped)
      setFormError(
        Object.keys(mapped).length > 0
          ? (first(general) ?? null)
          : (first(general) ?? error.message ?? 'Something went wrong. Please try again.'),
      )
      setStatus('error')
      focusFirstInvalid(mapped)
    }
  }

  return { formRef, onSubmit, status, fieldErrors, formError, submitting: status === 'submitting' }
}
