import { cn } from "cn"
import type { ReactNode } from "react"

import type { EventActor } from "@/api"
import { EventActorLabel } from "@/components/event-actor-label"
import { TimeSince } from "@/components/time-since"
import { useText } from "@/i18n/language"

type Props = {
  actor: EventActor
  at: string
  /** What else there is to know, in spans and buttons. */
  children?: ReactNode
  className?: string
}

/** Who wrote something, and when. */
export function Byline({ actor, at, children, className }: Props) {
  const text = useText()
  return (
    <p
      className={cn(
        "wrap-anywhere flex flex-wrap gap-x-3 supporting-text text-muted-foreground leading-5",
        className
      )}
    >
      <EventActorLabel actor={actor} />
      <TimeSince time={at} phrase={text.ago} />
      {children}
    </p>
  )
}
