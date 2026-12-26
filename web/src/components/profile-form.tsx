import { Form } from "@base-ui/react/form"
import { useRef, useState } from "react"

import type { Profile } from "@/api"
import { AddressInput } from "@/components/address-input"
import { FailureMessage } from "@/components/failure-message"
import { FormActions } from "@/components/form-actions"
import { FormField } from "@/components/form-field"
import { FormFields } from "@/components/form-fields"
import { SpecialtyField } from "@/components/specialty-field"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"

type Values = { website: string }
type Props = {
  saved: Profile
  onSubmit: (profile: Profile) => Promise<void>
}

export function ProfileForm({ saved, onSubmit }: Props) {
  const text = useText()
  const [original] = useState(saved)
  const [specialties, setSpecialties] = useState(original.specialties)
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit(
    ({ website }: Values) => onSubmit({ website, specialties }),
    { invalid_website: "website" }
  )
  const form = useRef<HTMLFormElement>(null)
  useUnsavedInput(() => {
    if (!form.current) return false
    return (
      new FormData(form.current).get("website") !== original.website ||
      specialties.length !== original.specialties.length ||
      specialties.some((each) => !original.specialties.includes(each))
    )
  })

  return (
    <Form<Values>
      ref={form}
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <FormFields pending={pending}>
        <FormField name="website" label={text.profile.website}>
          <AddressInput defaultValue={original.website} />
        </FormField>
        <SpecialtyField chosen={specialties} onChange={setSpecialties} />
      </FormFields>
      {formFailure && <FailureMessage failure={formFailure} />}
      <FormActions
        submitLabel={text.save}
        pendingLabel={text.saving}
        pending={pending}
      />
    </Form>
  )
}
