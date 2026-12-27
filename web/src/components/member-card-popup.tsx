import { Popover } from "@base-ui/react/popover"
import type { ComponentProps } from "react"

import { MemberCardContent } from "@/components/member-card-content"
import { useMemberNames } from "@/hooks/use-member-names"
import { visibleText } from "@/visible-text"

type Props = Omit<ComponentProps<typeof Popover.Popup>, "children"> & {
  userId: string
  /** The name the card is at, where it is not the trigger of the popover. */
  anchor?: Popover.Positioner.Props["anchor"]
  /** One of its links was followed. */
  onLeave: () => void
}

/** The card of a member in the popover around it. */
export function MemberCardPopup({ userId, anchor, onLeave, ...props }: Props) {
  const name = useMemberNames().get(userId)
  if (name === undefined) return null
  return (
    // The generated PopoverContent takes no anchor.
    <Popover.Portal>
      <Popover.Positioner
        anchor={anchor}
        align="start"
        sideOffset={4}
        className="isolate z-50"
      >
        <Popover.Popup
          {...props}
          data-slot="popover-content"
          aria-label={visibleText(name)}
          className="flex max-h-(--available-height) w-72 origin-(--transform-origin) flex-col gap-2.5 overflow-y-auto rounded-lg p-2.5 text-popover-foreground text-sm shadow-md outline-hidden ring-1 ring-foreground/10 duration-100 data-closed:fade-out-0 data-closed:zoom-out-95 data-open:fade-in-0 data-open:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 data-closed:animate-out data-open:animate-in"
        >
          <MemberCardContent userId={userId} onLeave={onLeave} />
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  )
}
