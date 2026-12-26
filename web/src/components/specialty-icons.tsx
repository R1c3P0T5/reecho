import { cn } from "cn"

import { categoryColor } from "@/categories"
import { CategoryIcon } from "@/components/category-icon"
import { useText } from "@/i18n/language"
import { type Specialty, specialtyLabels } from "@/specialties"

/** The specialties where only their icons fit. */
export function SpecialtyIcons({ specialties }: { specialties: Specialty[] }) {
  const text = useText()
  if (specialties.length === 0) return null
  const names = specialties.map((specialty) => specialtyLabels[specialty])
  return (
    <span className="ml-auto flex shrink-0 items-center gap-1 pl-1">
      {names.map((name) => (
        <CategoryIcon
          key={name}
          category={name}
          className={cn(
            "size-3.5",
            categoryColor(name)?.text ?? "text-muted-foreground"
          )}
        />
      ))}
      <span className="sr-only">
        {text.specialties.title}: {names.join(", ")}
      </span>
    </span>
  )
}
