import { ActorLabel } from "@/components/actor-label"
import { ClientAvatar } from "@/components/client-avatar"

/** The name of a client on a branch of the line that starts at its owner. */
export function ClientLabel({
  ownerId,
  name,
}: {
  ownerId: string
  name: string
}) {
  return (
    <>
      <span className="absolute inset-y-0 left-(--branch-left) border-input border-l group-last/client:hidden" />
      <span className="absolute top-0 left-(--branch-left) h-3.25 w-2 rounded-bl-sm border-input border-b border-l" />
      <ActorLabel avatar={<ClientAvatar ownerId={ownerId} />} name={name} />
    </>
  )
}
