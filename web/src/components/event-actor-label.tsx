import { CableIcon, SquareTerminalIcon, UserIcon } from "lucide-react"

import { actorName } from "@/actors"
import type { EventActor } from "@/api"
import { ActorLabel } from "@/components/actor-label"

const iconOf = ({ client, system }: EventActor) => {
  if (system) return CableIcon
  return client ? SquareTerminalIcon : UserIcon
}

/** A member, a client with its owner, or a sync. */
export function EventActorLabel({ actor }: { actor: EventActor }) {
  return <ActorLabel Icon={iconOf(actor)} name={actorName(actor)} />
}
