import type { SystemEvent } from "@/api"
import { writeDateTime } from "@/local-date-time"

export type SystemEventsOfDay = {
  /** Such as "2026-12-24", in the browser's time zone. */
  date: string
  events: SystemEvent[]
}

/** Keeps the order of the events. */
export function groupByDay(events: SystemEvent[]) {
  const days = new Map<string, SystemEventsOfDay>()
  for (const event of events) {
    const [date] = writeDateTime(new Date(event.at)).split(" ")
    const day = days.get(date) ?? { date, events: [] }
    day.events.push(event)
    days.set(date, day)
  }
  return [...days.values()]
}
