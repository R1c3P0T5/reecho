import { cn } from "cn"

import type { Competition } from "@/api"
import { phaseOf } from "@/competition-phase"
import { CompetitionTimes } from "@/components/competition-times"
import { UntrustedText } from "@/components/untrusted-text"
import { itemId } from "@/hooks/use-item-to-focus"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"

export function CompetitionItem({ competition }: { competition: Competition }) {
  const text = useText()
  const phase = phaseOf(competition, useNow())
  return (
    <li
      id={itemId("competition", competition.id)}
      tabIndex={-1}
      className={cn(
        "grid gap-x-4 gap-y-1 py-2 lg:grid-cols-[minmax(0,1fr)_6rem_22rem]",
        phase === "over" && "text-muted-foreground"
      )}
    >
      <p className="wrap-anywhere font-medium">
        <UntrustedText>{competition.name}</UntrustedText>
      </p>
      <div className="flex flex-wrap gap-x-4 lg:contents">
        <p className={cn(phase !== "running" && "text-muted-foreground")}>
          {text.phase[phase]}
        </p>
        <p className="text-muted-foreground">
          <CompetitionTimes {...competition} />
        </p>
      </div>
    </li>
  )
}
