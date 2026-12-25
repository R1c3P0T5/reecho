import type { TeamEvent } from "@/api"
import { EventItem } from "@/components/event-item"
import { TeamEventSentence } from "@/components/team-event-sentence"
import type { TeamNames } from "@/team-activity"

type Props = { event: TeamEvent; names: TeamNames }

export function TeamEventItem({ event, names }: Props) {
  return (
    <EventItem id={event.seq} at={event.at}>
      <TeamEventSentence event={event} names={names} />
    </EventItem>
  )
}
