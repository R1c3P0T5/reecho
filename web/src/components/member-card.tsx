import { cn } from "cn"
import { type ReactNode, useState } from "react"

import { MemberCardContent } from "@/components/member-card-content"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useMemberNames } from "@/hooks/use-member-names"
import { visibleText } from "@/visible-text"

type Props = {
  /** Unset for an actor that is no member, which leaves the name as it is. */
  userId?: string
  /** The name that opens the card. */
  children: ReactNode
  className?: string
}

/** Opens the card of a member from their name. Who has left the team has none. */
export function MemberCard({ userId, children, className }: Props) {
  const name = useMemberNames().get(userId ?? "")
  const [open, setOpen] = useState(false)
  if (!userId || name === undefined) return children

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        openOnHover
        closeDelay={150}
        // A name stands in a line of text, so it takes no size of a button on a phone.
        className={cn(
          "cursor-pointer rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-0 max-md:min-w-0",
          className
        )}
      >
        {children}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={visibleText(name)}
        className="max-h-(--available-height) overflow-y-auto"
      >
        <MemberCardContent userId={userId} onLeave={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  )
}
