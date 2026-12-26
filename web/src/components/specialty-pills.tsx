import { cn } from "cn"

import { CategoryPill } from "@/components/category-pill"
import { useText } from "@/i18n/language"
import { type Specialty, specialtyLabels } from "@/specialties"

type Props = { specialties: Specialty[]; className?: string }

/** What a member is good at. */
export function SpecialtyPills({ specialties, className }: Props) {
  const text = useText()
  return (
    <ul
      aria-label={text.specialties.title}
      className={cn("flex flex-wrap gap-1", className)}
    >
      {specialties.map((specialty) => (
        <li key={specialty} className="min-w-0">
          <CategoryPill category={specialtyLabels[specialty]} />
        </li>
      ))}
    </ul>
  )
}
