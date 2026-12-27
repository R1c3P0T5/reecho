import { cn } from "cn"

import { useText } from "@/i18n/language"

type Props = { weight: number; className?: string; wordClassName?: string }

/** What CTFtime counts a competition as, with the number to be seen first. */
export function CompetitionWeight({ weight, className, wordClassName }: Props) {
  const text = useText()
  // CTFtime gives 0 to an event that yields no rating points.
  const isRated = weight > 0
  return (
    <p
      className={cn(
        "flex shrink-0 items-baseline gap-1.5 text-muted-foreground leading-6",
        className
      )}
    >
      <span className={wordClassName}>{text.ctftime.weight}</span>
      <span
        className={cn(
          "tabular-nums",
          isRated && "font-semibold text-foreground text-lg leading-6"
        )}
      >
        {weight}
      </span>
    </p>
  )
}
