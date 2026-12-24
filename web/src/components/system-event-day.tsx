import { useId } from "react"

import { SystemEventItem } from "@/components/system-event-item"
import { formatDay } from "@/i18n/format-date-time"
import { useLanguage } from "@/i18n/language"
import type { SystemEventsOfDay } from "@/system-event-days"

export function SystemEventDay({ day }: { day: SystemEventsOfDay }) {
  const { language } = useLanguage()
  const headingId = useId()
  const { date, events } = day
  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <h2 id={headingId} className="border-b pb-2 font-semibold">
        <time dateTime={date}>{formatDay(events[0].at, language)}</time>
      </h2>
      <ol className="divide-y border-b">
        {events.map((event) => (
          <SystemEventItem key={event.id} event={event} />
        ))}
      </ol>
    </section>
  )
}
