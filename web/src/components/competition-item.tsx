import { cn } from "cn"

import type { Competition, Membership } from "@/api"
import { competitionPath } from "@/competition-path"
import { phaseOf } from "@/competition-phase"
import { CompetitionActions } from "@/components/competition-actions"
import { CompetitionTimes } from "@/components/competition-times"
import { NameLink } from "@/components/name-link"
import { UntrustedText } from "@/components/untrusted-text"
import { useCompetitionClock } from "@/hooks/use-competition-clock"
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
  const clock = useCompetitionClock(competition)
  return (
    <li
      id={itemId("competition", competition.id)}
      tabIndex={-1}
      className={cn(
        "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-2 lg:grid-cols-[minmax(0,1fr)_10rem_19rem_auto] xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_10rem_19rem_7rem_auto]",
        phase === "over" && "text-muted-foreground"
      )}
    >
      <div className="wrap-anywhere xl:contents">
        <p className="font-medium">
          <NameLink to={competitionPath(competition)}>
            <UntrustedText>{competition.name}</UntrustedText>
          </NameLink>
        </p>
        <p className="text-muted-foreground">
          <span className="sr-only">{text.handle} </span>
          <UntrustedText>{competition.handle}</UntrustedText>
        </p>
      </div>
      <div className="col-start-1 flex flex-col gap-x-4 sm:flex-row lg:contents">
        <p
          className={cn(
            "tabular-nums lg:col-start-2 xl:col-start-3",
            phase !== "running" && "text-muted-foreground"
          )}
        >
          {clock}
        </p>
        {(competition.starts_at || competition.ends_at) && (
          <p className="text-muted-foreground lg:col-start-3 xl:col-start-4">
            <CompetitionTimes {...competition} />
          </p>
        )}
        {competition.total > 0 && (
          <p className="text-right text-muted-foreground tabular-nums max-xl:hidden xl:col-start-5">
            {text.solvedOf(competition.solved, competition.total)}
          </p>
        )}
      </div>
      <div className="col-start-2 row-span-2 row-start-1 lg:col-start-4 lg:row-span-1 xl:col-start-6">
        <CompetitionActions
          competition={competition}
          team={team}
          onChanged={onChanged}
        />
      </div>
    </li>
  )
}
