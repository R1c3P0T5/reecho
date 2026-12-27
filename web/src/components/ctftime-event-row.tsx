import { CheckIcon } from "lucide-react"

import { ctftimeLogoAddress, type ListedCTFtimeEvent } from "@/api"
import { competitionPath } from "@/competition-path"
import { CompetitionPeriod } from "@/components/competition-period"
import { CompetitionRow } from "@/components/competition-row"
import { ctftimeEventLink } from "@/components/ctftime-event-link"
import { Badge } from "@/components/ui/badge"
import { ItemDescription } from "@/components/ui/item"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

type Props = { event: ListedCTFtimeEvent; teamId: string }

/** An event that can become a competition of the team, or the competition that it has become. */
export function CTFtimeEventRow({ event, teamId }: Props) {
  const text = useText()
  const { competition, organizers, location } = event
  const place = event.onsite
    ? location || text.ctftime.onsite
    : text.ctftime.online
  return (
    <CompetitionRow
      name={event.name}
      link={
        competition
          ? { to: competitionPath({ ...competition, team: teamId }) }
          : ctftimeEventLink(event.number)
      }
      logo={
        event.has_logo ? ctftimeLogoAddress(teamId, event.number) : undefined
      }
      description={
        organizers.length > 0 && (
          <ItemDescription className="line-clamp-1">
            <UntrustedText>{organizers.join(", ")}</UntrustedText>
          </ItemDescription>
        )
      }
      schedule={
        <CompetitionPeriod
          starts_at={event.starts_at}
          ends_at={event.ends_at}
        />
      }
      details={
        <>
          <p className="line-clamp-1">
            <UntrustedText>{place}</UntrustedText>
          </p>
          {event.teams !== null && (
            <p className="shrink-0 tabular-nums">
              {text.ctftime.teams(event.teams)}
            </p>
          )}
        </>
      }
      tags={
        <>
          {competition && (
            <Badge variant="outline" className="border-line">
              <CheckIcon data-icon="inline-start" aria-hidden="true" />
              {text.ctftime.added}
            </Badge>
          )}
          {event.format && (
            <Badge variant="secondary">{text.formats[event.format]}</Badge>
          )}
        </>
      }
      weight={event.weight}
    />
  )
}
