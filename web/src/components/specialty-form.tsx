import { useId, useState } from "react"

import { FailureMessage } from "@/components/failure-message"
import { FormActions } from "@/components/form-actions"
import { FormFields } from "@/components/form-fields"
import { SpecialtyToggle } from "@/components/specialty-toggle"
import { useSubmit } from "@/hooks/use-submit"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"
import { allSpecialties, maxSpecialties, type Specialty } from "@/specialties"

type Props = {
  saved: Specialty[]
  onSubmit: (specialties: Specialty[]) => Promise<void>
}

export function SpecialtyForm({ saved, onSubmit }: Props) {
  const text = useText()
  const [original] = useState(saved)
  const [chosen, setChosen] = useState(original)
  const { submit, failure, pending } = useSubmit(onSubmit)
  const noteId = useId()
  const isFull = chosen.length >= maxSpecialties
  useUnsavedInput(
    () =>
      chosen.length !== original.length ||
      chosen.some((specialty) => !original.includes(specialty))
  )

  function toggle(specialty: Specialty) {
    setChosen(
      chosen.includes(specialty)
        ? chosen.filter((other) => other !== specialty)
        : [...chosen, specialty]
    )
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submit(chosen)
      }}
      className="flex flex-col gap-4"
    >
      <FormFields pending={pending}>
        <fieldset className="min-w-0">
          <legend className="mb-2 font-medium">{text.specialties.title}</legend>
          <div className="flex flex-wrap gap-2 max-md:gap-y-3">
            {allSpecialties.map((specialty) => (
              <SpecialtyToggle
                key={specialty}
                specialty={specialty}
                chosen={chosen.includes(specialty)}
                disabled={isFull && !chosen.includes(specialty)}
                reasonId={noteId}
                onToggle={() => toggle(specialty)}
              />
            ))}
          </div>
          <p
            id={noteId}
            role="status"
            className="mt-2 text-pretty text-muted-foreground"
          >
            {isFull
              ? text.specialties.full(maxSpecialties)
              : text.specialties.limit(maxSpecialties)}
          </p>
        </fieldset>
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
