import { PencilIcon, PlusIcon } from "lucide-react"
import { useId, useState } from "react"

import { changeSpecialties, type User } from "@/api"
import { InPlaceForm } from "@/components/in-place-form"
import { SpecialtyForm } from "@/components/specialty-form"
import { SpecialtyPills } from "@/components/specialty-pills"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"
import type { Specialty } from "@/specialties"

type Props = {
  specialties: Specialty[]
  /** Resolves once the page shows the saved list. */
  onSaved: (user: User) => void | Promise<void>
}

/** The specialties of the user, and the form that changes them in their place. */
export function OwnSpecialties({ specialties, onSaved }: Props) {
  const text = useText()
  const [isEditing, setIsEditing] = useState(false)
  const editId = useId()
  const close = () => setIsEditing(false)

  if (isEditing) {
    return (
      <InPlaceForm
        label={text.specialties.edit}
        onClose={close}
        elementToFocus={() => document.getElementById(editId)}
        className="max-w-message"
      >
        <SpecialtyForm
          saved={specialties}
          onSubmit={async (chosen) => {
            await onSaved(await changeSpecialties(chosen))
            close()
          }}
        />
      </InPlaceForm>
    )
  }
  const isEmpty = specialties.length === 0
  const Icon = isEmpty ? PlusIcon : PencilIcon
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {!isEmpty && <SpecialtyPills specialties={specialties} />}
      <Button
        id={editId}
        variant="ghost"
        size="sm"
        className="max-md:h-10"
        aria-label={isEmpty ? undefined : text.specialties.edit}
        onClick={() => setIsEditing(true)}
      >
        <Icon data-icon="inline-start" />
        {isEmpty ? text.specialties.add : text.edit}
      </Button>
    </div>
  )
}
