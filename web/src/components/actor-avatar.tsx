import { cn } from "cn"
import { CableIcon } from "lucide-react"

import type { EventActor } from "@/api"
import { ClientAvatar } from "@/components/client-avatar"
import { MemberAvatar } from "@/components/member-avatar"

type Props = { actor: EventActor; className?: string }

/** Stands beside the name of whoever did something. */
export function ActorAvatar({ actor, className }: Props) {
  if (actor.system) {
    return (
      <CableIcon
        aria-hidden="true"
        className={cn(
          "inline size-4 shrink-0 text-muted-foreground",
          className
        )}
      />
    )
  }
  const { user, client } = actor
  if (client) return <ClientAvatar ownerId={user.id} className={className} />
  return (
    <MemberAvatar userId={user.id} name={user.name} className={className} />
  )
}
