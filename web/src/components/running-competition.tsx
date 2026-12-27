import type { ReactNode } from "react"
import type { ListedCompetition } from "@/api"
import { competitionPath } from "@/competition-path"
import { CompetitionCard } from "@/components/competition-card"
import { CompetitionClockLine } from "@/components/competition-clock-line"
import { CompetitionLogo } from "@/components/competition-logo"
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
    <CompetitionCard
      id={itemId("competition", competition.id)}
      tabIndex={-1}
      name={competition.name}
      link={{ to: competitionPath(competition) }}
      className="outline-none focus-visible:ring-2 focus-visible:ring-ring"
      logo={
        competition.logo && (
          <CompetitionLogo
            competition={competition}
            className="size-full items-center justify-center"
          />
        )
      }
    >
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
    </CompetitionCard>
  )
}
