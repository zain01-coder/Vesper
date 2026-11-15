import { createAddress } from '../../api/addresses.js'
import { Field } from '../form/Field.jsx'
import { FormMessage } from '../form/FormMessage.jsx'
import { useFormSubmit } from '../form/useFormSubmit.js'
import { Button } from '../ui/Button.jsx'

const PHONE = /^\+?[0-9][0-9 -]{6,18}$/ // mirrors the server's validator; the server decides

function validate({ label, line1, area, city, phone }) {
  const errors = {}
  if (!label.trim()) errors.label = 'Give this address a name, like Home or Office.'
  if (!line1.trim()) errors.line1 = 'Enter the house, street or building.'
  if (!area.trim()) errors.area = 'Enter the area or neighbourhood.'
  if (!city.trim()) errors.city = 'Enter the city.'
  if (!phone.trim()) errors.phone = 'Enter a phone number the rider can call.'
  else if (!PHONE.test(phone.trim())) errors.phone = 'Use digits only, with an optional + at the start.'
  return errors
}

/** Saves a new delivery address for the signed-in user, then hands it to `onSaved`. */
export function AddressForm({ onSaved, onCancel }) {
  const { formRef, onSubmit, fieldErrors, formError, submitting } = useFormSubmit({
    validate,
    submit: async (values) => {
      const saved = await createAddress({
        label: values.label.trim(),
        line1: values.line1.trim(),
        area: values.area.trim(),
        city: values.city.trim(),
        phone: values.phone.trim(),
        delivery_notes: values.delivery_notes.trim(),
      })
      onSaved(saved)
    },
  })

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate aria-label="New address" className="flex flex-col gap-5">
      {formError && <FormMessage>{formError}</FormMessage>}
      <Field label="Address name" name="label" autoComplete="off" error={fieldErrors.label} hint="For example Home or Office." />
      <Field label="House, street or building" name="line1" autoComplete="address-line1" error={fieldErrors.line1} />
      <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
        <Field label="Area" name="area" autoComplete="address-level2" error={fieldErrors.area} />
        <Field label="City" name="city" defaultValue="Lahore" autoComplete="address-level1" error={fieldErrors.city} />
      </div>
      <Field label="Phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" error={fieldErrors.phone} />
      <Field label="Notes for the rider" name="delivery_notes" optional maxLength={300} error={fieldErrors.delivery_notes} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="ghost" disabled={submitting} aria-busy={submitting}>
          {submitting ? 'Saving address' : 'Save address'}
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  )
}
