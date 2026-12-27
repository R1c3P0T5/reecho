import type { Ref } from "react"

import { actorName } from "@/actors"
import type { ChallengeEvent, FullChallenge } from "@/api"
import { ActorAvatar } from "@/components/actor-avatar"
import { EventDetails } from "@/components/event-details"
import { EventSummary } from "@/components/event-summary"
import { MemberCard } from "@/components/member-card"
import { UntrustedText } from "@/components/untrusted-text"
import { useNow } from "@/hooks/use-now"
import { formatMoment } from "@/i18n/format-date-time"
import { useLanguage } from "@/i18n/language"

type Props = {
  ref?: Ref<HTMLLIElement>
  event: ChallengeEvent
  challenge: FullChallenge
}

export function ChallengeEventItem({ ref, event, challenge }: Props) {
  const { language } = useLanguage()
  const now = useNow()
  const { claim, finding } = subjectOf(event, challenge)
  return (
    <li
      ref={ref}
      tabIndex={-1}
      className="flex gap-3 py-1 supporting-text text-muted-foreground leading-5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <time dateTime={event.at} className="w-22 shrink-0 tabular-nums">
        {formatMoment(event.at, now, language)}
      </time>
      <div className="wrap-anywhere min-w-0">
        <p>
          <ActorAvatar
            actor={event.actor}
            className="mr-1.5 align-text-bottom"
          />
          <MemberCard userId={event.actor.user?.id}>
            <span className="text-foreground">
              <UntrustedText>{actorName(event.actor)}</UntrustedText>
            </span>
          </MemberCard>{" "}
          <EventSummary event={event} claim={claim} />
        </p>
        <EventDetails
          event={event}
          challenge={challenge}
          claim={claim}
          finding={finding}
        />
      </div>
    </li>
  )
}

function subjectOf(
  { data }: ChallengeEvent,
  { claims, findings }: FullChallenge
) {
  return {
    claim:
      "claim" in data ? claims.find(({ id }) => id === data.claim) : undefined,
    finding:
      "finding" in data
        ? findings.find(({ number }) => number === data.finding)
        : undefined,
  }
}
