import { ActorLabel } from "@/components/actor-label"
import { ClientAvatar } from "@/components/client-avatar"
import { MemberCard } from "@/components/member-card"

/** The name of a client on a branch of the line that starts at its owner, whose card it opens. */
export function ClientLabel({
  ownerId,
  name,
}: {
  ownerId: string
  name: string
}) {
  return (
    <>
      <span className="absolute inset-y-0 left-(--branch-left) border-line border-l group-last/client:hidden" />
      <span className="absolute top-0 left-(--branch-left) h-3.25 w-2 rounded-bl-sm border-line border-b border-l" />
      <MemberCard userId={ownerId} className="min-w-0 align-top">
        <ActorLabel avatar={<ClientAvatar ownerId={ownerId} />} name={name} />
      </MemberCard>
    </>
  )
}
