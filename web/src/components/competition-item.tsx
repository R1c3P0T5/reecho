import { cn } from "cn"

import type { Competition, Membership } from "@/api"
import { phaseOf } from "@/competition-phase"
import { CompetitionActions } from "@/components/competition-actions"
import { CompetitionTimes } from "@/components/competition-times"
import { UntrustedText } from "@/components/untrusted-text"
import { itemId } from "@/hooks/use-item-to-focus"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"

type Props = {
  competition: Competition
  team: Membership
  onChanged: () => Promise<void>
}

export function CompetitionItem({ competition, team, onChanged }: Props) {
  const text = useText()
  const phase = phaseOf(competition, useNow())
  return (
    <li
      id={itemId("competition", competition.id)}
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-2 lg:grid-cols-[minmax(0,1fr)_6rem_22rem_auto]",
        phase === "over" && "text-muted-foreground"
      )}
    >
      <p className="wrap-anywhere font-medium">
        <UntrustedText>{competition.name}</UntrustedText>
      </p>
      <div className="col-start-1 flex flex-col gap-x-4 sm:flex-row lg:contents">
        <p className={cn(phase !== "running" && "text-muted-foreground")}>
          {text.phase[phase]}
        </p>
        <p className="text-muted-foreground">
          <CompetitionTimes {...competition} />
        </p>
      </div>
      <div className="col-start-2 row-span-2 row-start-1 lg:col-start-4 lg:row-span-1">
        <CompetitionActions
          competition={competition}
          team={team}
          onChanged={onChanged}
        />
      </div>
    </li>
  )
}
