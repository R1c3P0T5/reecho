import type { Competition } from "@/api"
import { competitionPath } from "@/competition-path"
import { NameLink } from "@/components/name-link"
import { ShortDateTime } from "@/components/short-date-time"
import { TitledSection } from "@/components/titled-section"
import { UntrustedText } from "@/components/untrusted-text"
import { useCompetitionClock } from "@/hooks/use-competition-clock"
import { useText } from "@/i18n/language"

type Props = { competition: Competition; teamName?: string }

/** The competition that starts next. */
export function NextCompetition({ competition, teamName }: Props) {
  const text = useText()
  const clock = useCompetitionClock(competition)
  return (
    <TitledSection title={text.next}>
      {/* The link of the name covers the row. */}
      <div className="relative border-b py-2 hover:bg-muted">
        <p className="wrap-anywhere font-medium">
          <NameLink
            to={competitionPath(competition)}
            className="after:absolute after:inset-0"
          >
            <UntrustedText>{competition.name}</UntrustedText>
          </NameLink>
        </p>
        <p className="flex flex-wrap gap-x-3 text-muted-foreground">
          <span>{clock}</span>
          {competition.starts_at && (
            <span>
              <ShortDateTime>{competition.starts_at}</ShortDateTime>
            </span>
          )}
          {teamName && (
            <span className="wrap-anywhere">
              <UntrustedText>{teamName}</UntrustedText>
            </span>
          )}
        </p>
      </div>
    </TitledSection>
  )
}
