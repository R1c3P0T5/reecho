import { type ReactElement, useState } from "react"

import { MemberCardContent } from "@/components/member-card-content"
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card"
import { useMemberNames } from "@/hooks/use-member-names"

type Props = {
  userId: string
  /** The link to the member page. */
  children: ReactElement
}

/** Shows the card of a member over a link that already leads to their page. A press follows the link. */
export function MemberLinkCard({ userId, children }: Props) {
  const isMember = useMemberNames().has(userId)
  const [open, setOpen] = useState(false)
  if (!isMember) return children

  return (
    <HoverCard open={open} onOpenChange={setOpen}>
      <HoverCardTrigger delay={300} closeDelay={150} render={children} />
      <HoverCardContent
        align="start"
        alignOffset={0}
        className="flex max-h-(--available-height) w-72 flex-col gap-2.5 overflow-y-auto"
      >
        <MemberCardContent userId={userId} onLeave={() => setOpen(false)} />
      </HoverCardContent>
    </HoverCard>
  )
}
