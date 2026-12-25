import { UserIcon } from "lucide-react"

import { ActorLabel } from "@/components/actor-label"

export const MemberLabel = ({ name }: { name: string }) => (
  <ActorLabel Icon={UserIcon} name={name} />
)
