import { ActorLabel } from "@/components/actor-label"
import { MemberAvatar } from "@/components/member-avatar"

type Props = { userId: string; name: string }

export const MemberLabel = ({ userId, name }: Props) => (
  <ActorLabel
    avatar={<MemberAvatar userId={userId} name={name} />}
    name={name}
  />
)
