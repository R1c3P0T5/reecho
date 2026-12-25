import { Popover } from "@base-ui/react/popover"
import { cn } from "cn"

import { UntrustedText } from "@/components/untrusted-text"

const bringIntoView = (option: HTMLElement | null) =>
  option?.scrollIntoView({ block: "nearest" })

type Props = {
  completion: {
    listId: string
    /** Where the list goes. */
    anchor: Popover.Positioner.Props["anchor"]
    found: string[]
    activeIndex: number
    setActive: (index: number) => void
    choose: (entry: string) => void
  }
  /** What the entries are. */
  label: string
  /** What screen readers hear once there are entries. */
  announcement: string
}

/** What to choose from, at the place in the text field that keeps the focus and takes the keys. */
export function CompletionList({ completion, label, announcement }: Props) {
  const { listId, anchor, found, activeIndex, setActive, choose } = completion
  return (
    <>
      <p role="status" className="sr-only">
        {found.length > 0 && announcement}
      </p>
      <Popover.Root open={found.length > 0}>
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
              className="max-h-[min(15rem,var(--available-height))] w-56 overflow-y-auto rounded-lg bg-popover p-1 text-popover-foreground shadow-md outline-hidden ring-1 ring-foreground/10"
            >
              <div id={listId} role="listbox" aria-label={label}>
                {found.map((entry, index) => (
                  // biome-ignore lint/a11y/useKeyWithClickEvents: the field takes the keys
                  <div
                    key={entry}
                    ref={index === activeIndex ? bringIntoView : undefined}
                    id={`${listId}-${index}`}
                    role="option"
                    tabIndex={-1}
                    aria-selected={index === activeIndex}
                    onMouseMove={() => setActive(index)}
                    onClick={() => choose(entry)}
                    className={cn(
                      "wrap-anywhere cursor-pointer rounded-md px-2 py-1 max-md:py-2.5",
                      index === activeIndex && "bg-secondary font-medium"
                    )}
                  >
                    <UntrustedText>{entry}</UntrustedText>
                  </div>
                ))}
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  )
}
