import type { ReactNode } from "react"
import { Link } from "react-router"

import type { ListedCompetition } from "@/api"
import { competitionPath } from "@/competition-path"
import { CompetitionClockLine } from "@/components/competition-clock-line"
import { CompetitionProgress } from "@/components/competition-progress"
import { UntrustedText } from "@/components/untrusted-text"
import { itemId } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = {
  competition: ListedCompetition
  /** Stands after the times. */
  teamName?: string
  /** Stands below the progress. */
  children?: ReactNode
}

/** A card that opens the competition from anywhere on it. */
export function RunningCompetition({ competition, teamName, children }: Props) {
  const text = useText()
  return (
    <li
      id={itemId("competition", competition.id)}
      tabIndex={-1}
      className="wrap-anywhere relative flex min-w-0 flex-col gap-2 rounded-md border bg-card p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <h3 className="font-semibold text-lg leading-7">
        {/* Covers the whole card. */}
        <Link
          to={competitionPath(competition)}
          className="outline-none after:absolute after:-inset-px after:rounded-md hover:after:border hover:after:border-input focus-visible:after:border-2 focus-visible:after:border-ring"
        >
          <UntrustedText>{competition.name}</UntrustedText>
        </Link>
      </h3>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 empty:hidden">
        <CompetitionClockLine competition={competition} />
        {teamName && (
          <p className="text-muted-foreground">
            <UntrustedText>{teamName}</UntrustedText>
          </p>
        )}
      </div>
      {competition.total > 0 ? (
        <CompetitionProgress competition={competition} />
      ) : (
        <p className="text-muted-foreground">{text.noChallenges}</p>
      )}
      {children}
    </li>
  )
}
