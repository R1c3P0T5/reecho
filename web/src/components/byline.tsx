import { BotIcon, UserIcon } from "lucide-react"
import type { ReactNode } from "react"

import { actorName } from "@/actors"
import type { Actor } from "@/api"
import { ActorLabel } from "@/components/actor-label"
import { TimeSince } from "@/components/time-since"
import { useText } from "@/i18n/language"

type Props = {
  actor: Actor
  at: string
  /** What else there is to know, in spans. */
  children?: ReactNode
}

/** Who wrote something, and when. */
export function Byline({ actor, at, children }: Props) {
  const text = useText()
  return (
    <p className="wrap-anywhere flex flex-wrap gap-x-3 text-[13px] text-muted-foreground leading-5">
      <ActorLabel
        Icon={actor.agent ? BotIcon : UserIcon}
        name={actorName(actor)}
      />
      <TimeSince time={at} phrase={text.ago} />
      {children}
    </p>
  )
}
