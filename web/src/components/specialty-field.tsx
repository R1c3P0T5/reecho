import { useId } from "react"

import { SpecialtyToggle } from "@/components/specialty-toggle"
import { useText } from "@/i18n/language"
import { allSpecialties, maxSpecialties, type Specialty } from "@/specialties"

type Props = {
  chosen: Specialty[]
  onChange: (chosen: Specialty[]) => void
}

export function SpecialtyField({ chosen, onChange }: Props) {
  const text = useText()
  const noteId = useId()
  const isFull = chosen.length >= maxSpecialties

  function toggle(specialty: Specialty) {
    onChange(
      chosen.includes(specialty)
        ? chosen.filter((other) => other !== specialty)
        : [...chosen, specialty]
    )
  }

  return (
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
  )
}
