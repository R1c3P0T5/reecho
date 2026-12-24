import type { Ref } from "react"

import { actorName } from "@/actors"
import type { ChallengeEvent, Claim } from "@/api"
import { EventDetails } from "@/components/event-details"
import { EventSummary } from "@/components/event-summary"
import { UntrustedText } from "@/components/untrusted-text"
import { useNow } from "@/hooks/use-now"
import { formatMoment } from "@/i18n/format-date-time"
import { useLanguage } from "@/i18n/language"

type Props = {
  ref?: Ref<HTMLLIElement>
  event: ChallengeEvent
  /** Every claim of the challenge. */
  claims: Claim[]
}

export function ChallengeEventItem({ ref, event, claims }: Props) {
  const { language } = useLanguage()
  const now = useNow()
  const claim =
    "claim" in event.data ? findClaim(claims, event.data.claim) : undefined
  return (
    <li
      ref={ref}
      tabIndex={-1}
      className="flex gap-3 py-1 text-[13px] text-muted-foreground leading-5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <time dateTime={event.at} className="w-22 shrink-0 tabular-nums">
        {formatMoment(event.at, now, language)}
      </time>
      <div className="wrap-anywhere min-w-0">
        <p>
          <span className="text-foreground">
            <UntrustedText>{actorName(event.actor)}</UntrustedText>
          </span>{" "}
          <EventSummary event={event} claim={claim} />
        </p>
        <EventDetails event={event} claim={claim} />
      </div>
    </li>
  )
}

const findClaim = (claims: Claim[], wanted: string) =>
  claims.find(({ id }) => id === wanted)
