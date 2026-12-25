import { cn } from "cn"
import { CableIcon, SquareTerminalIcon, UserIcon } from "lucide-react"
import type { ReactNode } from "react"

import { actorName } from "@/actors"
import type { EventActor } from "@/api"
import { ActorLabel } from "@/components/actor-label"
import { TimeSince } from "@/components/time-since"
import { useText } from "@/i18n/language"

type Props = {
  actor: EventActor
  at: string
  /** What else there is to know, in spans and buttons. */
  children?: ReactNode
  className?: string
}

const iconOf = ({ client, system }: EventActor) => {
  if (system) return CableIcon
  return client ? SquareTerminalIcon : UserIcon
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
      <ActorLabel Icon={iconOf(actor)} name={actorName(actor)} />
      <TimeSince time={at} phrase={text.ago} />
      {children}
    </p>
  )
}
