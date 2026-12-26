import { cn } from "cn"
import type { ReactNode } from "react"

import type { EventActor } from "@/api"
import { EventActorLabel } from "@/components/event-actor-label"
import { MemberCard } from "@/components/member-card"
import { TimeSince } from "@/components/time-since"
import { useText } from "@/i18n/language"

type Props = {
  actor: EventActor
  at: string
  /** Lets the name open the card of the member, who for a client is its owner. */
  hasMemberCard?: boolean
  /** What else there is to know, in spans and buttons. */
  children?: ReactNode
  className?: string
}

/** Who wrote something, and when. */
export function Byline({
  actor,
  at,
  hasMemberCard,
  children,
  className,
}: Props) {
  const text = useText()
  const author = <EventActorLabel actor={actor} />
  return (
    <p
      className={cn(
        "wrap-anywhere flex flex-wrap gap-x-3 supporting-text text-muted-foreground leading-5",
        className
      )}
    >
      {hasMemberCard && actor.user ? (
        <MemberCard
          userId={actor.user.id}
          className="-my-0.5 min-w-0 py-0.5 hover:text-foreground data-popup-open:text-foreground"
        >
          {author}
        </MemberCard>
      ) : (
        author
      )}
      <TimeSince time={at} phrase={text.ago} />
      {children}
    </p>
  )
}
