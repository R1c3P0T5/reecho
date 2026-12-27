import { cn } from "cn"
import { type ReactNode, useState } from "react"

import { MemberCardPopup } from "@/components/member-card-popup"
import { Popover, PopoverTrigger } from "@/components/ui/popover"
import { useMemberNames } from "@/hooks/use-member-names"
import { useSharesMemberCard } from "@/hooks/use-shares-member-card"

type Props = {
  /** Unset for an actor that is no member, which leaves the name as it is. */
  userId?: string
  /** The name that opens the card. */
  children: ReactNode
  className?: string
  /**
   * Set where a name in a long list lies over a control: a press does this, as
   * it would on the control, and only a hover opens the card.
   */
  onPress?: () => void
}

/** Opens the card of a member from their name. Who has left the team has none. */
export function MemberCard({ userId, children, className, onPress }: Props) {
  const isMember = useMemberNames().has(userId ?? "")
  const isShared = useSharesMemberCard()
  const [open, setOpen] = useState(false)
  if (!userId || !isMember) return children

  // A name stands in a line of text, so it takes no size of a button on a phone.
  const look = cn(
    "cursor-pointer rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-0 max-md:min-w-0",
    className
  )
  if (isShared) {
    return (
      // A plain button, as the rows of a long list must cost nothing more.
      <button
        type="button"
        tabIndex={-1}
        aria-haspopup={onPress ? undefined : "dialog"}
        data-member={userId}
        data-hover-only={onPress ? true : undefined}
        className={cn(look, onPress && "relative z-1")}
        onClick={onPress}
      >
        {children}
      </button>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger openOnHover closeDelay={150} className={look}>
        {children}
      </PopoverTrigger>
      <MemberCardPopup userId={userId} onLeave={() => setOpen(false)} />
    </Popover>
  )
}
