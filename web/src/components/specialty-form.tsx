import { useState } from "react"

import { FailureMessage } from "@/components/failure-message"
import { FormActions } from "@/components/form-actions"
import { FormFields } from "@/components/form-fields"
import { SpecialtyField } from "@/components/specialty-field"
import { useSubmit } from "@/hooks/use-submit"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"
import type { Specialty } from "@/specialties"

type Props = {
  saved: Specialty[]
  onSubmit: (specialties: Specialty[]) => Promise<void>
}

export function SpecialtyForm({ saved, onSubmit }: Props) {
  const text = useText()
  const [original] = useState(saved)
  const [chosen, setChosen] = useState(original)
  const { submit, failure, pending } = useSubmit(onSubmit)
  useUnsavedInput(
    () =>
      chosen.length !== original.length ||
      chosen.some((specialty) => !original.includes(specialty))
  )

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submit(chosen)
      }}
      className="flex flex-col gap-4"
    >
      <FormFields pending={pending}>
        <SpecialtyField chosen={chosen} onChange={setChosen} />
      </FormFields>
      {failure && !pending && <FailureMessage failure={failure} />}
      <FormActions
        submitLabel={text.save}
        pendingLabel={text.saving}
        pending={pending}
      />
    </form>
  )
}
