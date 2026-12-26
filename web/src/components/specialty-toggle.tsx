import { CategoryIcon } from "@/components/category-icon"
import { Button } from "@/components/ui/button"
import { type Specialty, specialtyLabels } from "@/specialties"

type Props = {
  specialty: Specialty
  chosen: boolean
  disabled: boolean
  /** Of the text that says why it is disabled. */
  reasonId: string
  onToggle: () => void
}

export function SpecialtyToggle({
  specialty,
  chosen,
  disabled,
  reasonId,
  onToggle,
}: Props) {
  return (
    <Button
      variant="outline"
      aria-pressed={chosen}
      aria-describedby={disabled ? reasonId : undefined}
      disabled={disabled}
      // Tab still reaches it, and its description says why it cannot be chosen.
      focusableWhenDisabled
      className="border-input font-normal max-md:h-10 data-disabled:opacity-50 aria-pressed:border-foreground aria-pressed:bg-secondary"
      onClick={onToggle}
    >
      <CategoryIcon
        category={specialtyLabels[specialty]}
        className="size-3.5"
      />
      {specialtyLabels[specialty]}
    </Button>
  )
}
