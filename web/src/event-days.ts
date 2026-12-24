import { writeDateTime } from "@/local-date-time"

export type EventsOfDay<Event> = {
  /** Such as "2026-12-24", in the browser's time zone. */
  date: string
  events: Event[]
}

/** Keeps the order of the events. */
export function groupByDay<Event extends { at: string }>(events: Event[]) {
  const days = new Map<string, EventsOfDay<Event>>()
  for (const event of events) {
    const [date] = writeDateTime(new Date(event.at)).split(" ")
    const day = days.get(date) ?? { date, events: [] }
    day.events.push(event)
    days.set(date, day)
  }
  return [...days.values()]
}
