import { cn } from "cn"

import { categoryColor } from "@/categories"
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

/** A pill, gray until it is chosen. */
export function SpecialtyToggle({
  specialty,
  chosen,
  disabled,
  reasonId,
  onToggle,
}: Props) {
  const label = specialtyLabels[specialty]
  const color = categoryColor(label)
  return (
    <Button
      variant={null}
      size="sm"
      aria-pressed={chosen}
      aria-describedby={disabled ? reasonId : undefined}
      disabled={disabled}
      // Tab still reaches it, and its description says why it cannot be chosen.
      focusableWhenDisabled
      className={cn(
        // A finger gets 40 px, up to the pills above and below.
        "relative min-h-0 rounded-full font-normal after:absolute after:inset-x-0 after:-inset-y-1.75 data-disabled:opacity-50 md:after:hidden",
        chosen
          ? [
              // The outline tells the choice without color.
              "border-current forced-color-adjust-none forced-colors:border-[Highlight] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]",
              color ? [color.fill, color.text] : "bg-foreground/15",
            ]
          : "bg-foreground/5 text-muted-foreground hover:bg-foreground/10"
      )}
      onClick={onToggle}
    >
      <CategoryIcon category={label} className="size-3.5" />
      {label}
    </Button>
  )
}
