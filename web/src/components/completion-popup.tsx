import { Popover } from "@base-ui/react/popover"
import { cn } from "cn"
import type { ReactNode } from "react"

type Props = {
  listId: string
  /** Where the list goes. */
  anchor: Popover.Positioner.Props["anchor"]
  open: boolean
  /** What the entries are. */
  label: string
  /** What screen readers hear once there are entries. */
  announcement: string
  className: string
  /** The options of the list. */
  children: ReactNode
  /** What stands below the list. */
  footer?: ReactNode
}

/** A list at the place in the text field that keeps the focus and takes the keys. */
export function CompletionPopup({
  listId,
  anchor,
  open,
  label,
  announcement,
  className,
  children,
  footer,
}: Props) {
  return (
    <>
      <p role="status" className="sr-only">
        {open && announcement}
      </p>
      <Popover.Root open={open}>
        <Popover.Portal>
          <Popover.Positioner
            anchor={anchor}
            side="bottom"
            align="start"
            sideOffset={2}
            // Flipping the alignment would move the left edge away from the sign.
            collisionAvoidance={{
              side: "flip",
              align: "shift",
              fallbackAxisSide: "none",
            }}
            className="isolate z-50"
          >
            <Popover.Popup
              initialFocus={false}
              finalFocus={false}
              // A press on the list or its scrollbar leaves the focus in the field.
              onMouseDown={(event) => event.preventDefault()}
              className={cn(
                "flex flex-col floating-popover rounded-lg p-1 text-popover-foreground shadow-md outline-hidden ring-1 ring-foreground/10",
                className
              )}
            >
              <div
                id={listId}
                role="listbox"
                aria-label={label}
                className="min-h-0 overflow-y-auto"
              >
                {children}
              </div>
              {footer}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  )
}
