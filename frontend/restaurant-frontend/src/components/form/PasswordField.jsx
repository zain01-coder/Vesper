import { useState } from 'react'

import { Field } from './Field.jsx'

/** A password input with a text show/hide toggle. Same props as Field. */
export function PasswordField(props) {
  const [visible, setVisible] = useState(false)

  return (
    <Field {...props}>
      {(input) => (
        <div className="relative">
          <input {...input} type={visible ? 'text' : 'password'} className={`${input.className} pr-20`} />
          <button
            type="button"
            aria-pressed={visible}
            aria-label="Show password"
            onClick={() => setVisible((value) => !value)}
            className="absolute inset-y-0 right-0 min-w-touch rounded-control px-4 text-small font-semibold text-ink-muted transition-colors duration-(--duration-micro) ease-state hover:text-ink"
          >
            {visible ? 'Hide' : 'Show'}
          </button>
        </div>
      )}
    </Field>
  )
}
