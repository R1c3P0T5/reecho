import type { ReactNode } from "react"

import type { ListedCompetition } from "@/api"
import { competitionPath } from "@/competition-path"
import { CompetitionClockLine } from "@/components/competition-clock-line"
import { CompetitionProgress } from "@/components/competition-progress"
import { NameLink } from "@/components/name-link"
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

/** The list around it gives the block its surface and widths. */
export function RunningCompetition({ competition, teamName, children }: Props) {
  const text = useText()
  return (
    <li
      id={itemId("competition", competition.id)}
      tabIndex={-1}
      // The link of the name covers the block.
      className="group/block relative flex flex-col gap-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="wrap-anywhere w-(--title-width,auto) font-semibold text-xl leading-7">
          <NameLink
            to={competitionPath(competition)}
            className="after:absolute after:inset-0"
          >
            <UntrustedText>{competition.name}</UntrustedText>
          </NameLink>
        </h3>
        <CompetitionClockLine competition={competition} />
        {teamName && (
          <p className="wrap-anywhere text-muted-foreground">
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
