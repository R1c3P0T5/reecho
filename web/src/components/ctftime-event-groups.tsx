import type { ListedCTFtimeEvent } from "@/api"
import { phaseOf } from "@/competition-phase"
import { CompetitionGroup } from "@/components/competition-group"
import {
  CompetitionRowList,
  WeightColumnTitle,
} from "@/components/competition-row"
import { CTFtimeEventRow } from "@/components/ctftime-event-row"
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
          columnTitle={
            group.events.some(({ weight }) => weight !== null) && (
              <WeightColumnTitle />
            )
          }
        >
          <CompetitionRowList>
            {group.events.map((event) => (
              <CTFtimeEventRow
                key={event.number}
                event={event}
                teamId={teamId}
              />
            ))}
          </CompetitionRowList>
        </CompetitionGroup>
      )
  )
}
