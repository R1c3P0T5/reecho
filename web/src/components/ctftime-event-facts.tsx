import type { ReactNode } from "react"

import type { ListedCTFtimeEvent } from "@/api"
import { UntrustedText } from "@/components/untrusted-text"
import { formatHours } from "@/i18n/format-duration"
import { useLanguage, useText } from "@/i18n/language"

type Props = { event: ListedCTFtimeEvent }

/** What tells one event from another, beside its name, times, format and weight. */
export function CTFtimeEventFacts({ event }: Props) {
  const text = useText()
  const { language } = useLanguage()
  const { location, organizers } = event
  const place = event.onsite
    ? location
      ? text.ctftime.onsiteAt(location)
      : text.ctftime.onsite
    : text.ctftime.online
  const facts: [string, ReactNode][] = [
    [
      "length",
      formatHours(
        Date.parse(event.ends_at) - Date.parse(event.starts_at),
        language
      ),
    ],
    ["place", <UntrustedText key="place">{place}</UntrustedText>],
    ["teams", event.teams !== null && text.ctftime.teams(event.teams)],
  ]
  return (
    <div className="wrap-anywhere flex flex-col gap-1 text-muted-foreground">
      <ul className="flex flex-wrap gap-x-3 tabular-nums">
        {facts.map(([key, fact]) => fact && <li key={key}>{fact}</li>)}
      </ul>
      {organizers.length > 0 && (
        <p>
          <UntrustedText>{organizers.join(", ")}</UntrustedText>
        </p>
      )}
    </div>
  )
}
