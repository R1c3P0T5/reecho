import type { ReactNode } from "react"

import { competitionLogoAddress, type ListedCompetition } from "@/api"
import { competitionPath } from "@/competition-path"
import { CompetitionCard } from "@/components/competition-card"
import { CompetitionClockLine } from "@/components/competition-clock-line"
import { CompetitionProgress } from "@/components/competition-progress"
import { FormatAndWeight } from "@/components/format-and-weight"
import { UntrustedText } from "@/components/untrusted-text"
import { itemId } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = {
  competition: ListedCompetition
  teamName?: string
  /** Stands below the progress. */
  children?: ReactNode
}

/** A card that opens the competition from anywhere on it. */
export function RunningCompetition({ competition, teamName, children }: Props) {
  const text = useText()
  const { id, logo, total, starts_at, ends_at } = competition
  // With a start and no end, the clock has nothing to say.
  const hasClock = Boolean(ends_at) || !starts_at
  return (
    <CompetitionCard
      id={itemId("competition", id)}
      tabIndex={-1}
      name={competition.name}
      link={{ to: competitionPath(competition) }}
      className="outline-none focus-visible:ring-2 focus-visible:ring-ring"
      logo={logo ? competitionLogoAddress(id, logo) : undefined}
      description={
        <>
          {teamName && (
            <p className="line-clamp-1">
              <UntrustedText>{teamName}</UntrustedText>
            </p>
          )}
          <FormatAndWeight
            format={competition.format}
            weight={competition.weight}
          />
        </>
      }
      footer={hasClock && <CompetitionClockLine competition={competition} />}
    >
      {total > 0 ? (
        <CompetitionProgress competition={competition} />
      ) : (
        <p className="text-muted-foreground">{text.noChallenges}</p>
      )}
      {children}
    </CompetitionCard>
  )
}
