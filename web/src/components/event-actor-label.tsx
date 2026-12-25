import { actorName } from "@/actors"
import type { EventActor } from "@/api"
import { ActorAvatar } from "@/components/actor-avatar"
import { ActorLabel } from "@/components/actor-label"

/** A member, a client with its owner, or a sync. */
export function EventActorLabel({ actor }: { actor: EventActor }) {
  return (
    <ActorLabel
      avatar={<ActorAvatar actor={actor} />}
      name={actorName(actor)}
    />
  )
}
