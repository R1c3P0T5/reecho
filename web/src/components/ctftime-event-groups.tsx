import type { ListedCTFtimeEvent } from "@/api"
import { phaseOf } from "@/competition-phase"
import { CompetitionGroup } from "@/components/competition-group"
import { CTFtimeEventCard } from "@/components/ctftime-event-card"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"

type Props = { events: ListedCTFtimeEvent[]; teamId: string }

/** The events that are running, then those to come. */
export function CTFtimeEventGroups({ events, teamId }: Props) {
  const text = useText()
  const now = useNow()
  const groups = [
    { phase: "running", title: text.phase.running },
    { phase: "upcoming", title: text.upcoming },
  ].map(({ phase, title }) => ({
    title,
    events: events.filter((event) => phaseOf(event, now) === phase),
  }))
  return groups.map(
    (group) =>
      group.events.length > 0 && (
        <CompetitionGroup
          key={group.title}
          title={group.title}
          count={group.events.length}
        >
          {/* Not auto-fit, so that the cards of both groups are equally wide. */}
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(20rem,100%),1fr))] gap-3">
            {group.events.map((event) => (
              <CTFtimeEventCard
                key={event.number}
                event={event}
                teamId={teamId}
              />
            ))}
          </ul>
        </CompetitionGroup>
      )
  )
}
