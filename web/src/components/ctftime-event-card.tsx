import { CheckIcon } from "lucide-react"

import type { ListedCTFtimeEvent } from "@/api"
import { competitionPath } from "@/competition-path"
import { CompetitionCard } from "@/components/competition-card"
import { CompetitionTimes } from "@/components/competition-times"
import { CTFtimeEventFacts } from "@/components/ctftime-event-facts"
import { ctftimeEventLink } from "@/components/ctftime-event-link"
import { useText } from "@/i18n/language"

type Props = { event: ListedCTFtimeEvent; teamId: string }

/** An event that can become a competition of the team, or the competition that it has become. */
export function CTFtimeEventCard({ event, teamId }: Props) {
  const text = useText()
  const { competition } = event
  return (
    <CompetitionCard
      name={event.name}
      link={
        competition
          ? { to: competitionPath({ ...competition, team: teamId }) }
          : ctftimeEventLink(event.number)
      }
      className="[&_h3]:line-clamp-3"
    >
      <p className="tabular-nums">
        <CompetitionTimes starts_at={event.starts_at} ends_at={event.ends_at} />
      </p>
      <CTFtimeEventFacts event={event} isShortened />
      {competition && (
        <p className="mt-auto flex items-center gap-1.5 font-medium">
          <CheckIcon aria-hidden="true" className="size-4" />
          {text.ctftime.added}
        </p>
      )}
    </CompetitionCard>
  )
}
