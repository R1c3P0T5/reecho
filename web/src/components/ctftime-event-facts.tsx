import { cn } from "cn"
import type { ReactNode } from "react"

import type { ListedCTFtimeEvent } from "@/api"
import { UntrustedText } from "@/components/untrusted-text"
import { formatHours } from "@/i18n/format-duration"
import { useLanguage, useText } from "@/i18n/language"

type Props = {
  event: ListedCTFtimeEvent
  /** Keeps a long place or many organizers to one line each. */
  isShortened?: boolean
}

/** What tells one event from another, beside its name and times. */
export function CTFtimeEventFacts({ event, isShortened }: Props) {
  const text = useText()
  const { language } = useLanguage()
  const { location, organizers } = event
  const short = isShortened && "line-clamp-1"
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
    ["format", event.format && text.formats[event.format]],
    ["weight", event.weight !== null && text.ctftime.weight(event.weight)],
    [
      "place",
      <span key="place" className={cn(short)}>
        <UntrustedText>{place}</UntrustedText>
      </span>,
    ],
    ["teams", event.teams !== null && text.ctftime.teams(event.teams)],
  ]
  return (
    <div className="wrap-anywhere flex flex-col gap-1 text-muted-foreground">
      <ul className="flex flex-wrap gap-x-3 tabular-nums">
        {facts.map(([key, fact]) => fact && <li key={key}>{fact}</li>)}
      </ul>
      {organizers.length > 0 && (
        <p className={cn(short)}>
          <UntrustedText>{organizers.join(", ")}</UntrustedText>
        </p>
      )}
    </div>
  )
}
