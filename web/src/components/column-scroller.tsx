import { cn } from "cn"
import { type ReactNode, useEffect, useRef } from "react"

import type { ChallengeState } from "@/api"
import { useColumnPosition } from "@/hooks/use-column-position"
import { useIsPhone } from "@/hooks/use-is-phone"
import { useKeptScroll } from "@/hooks/use-kept-scroll"
import { useOverflow } from "@/hooks/use-overflow"
import { useText } from "@/i18n/language"

type Props = {
  /** The state whose column a phone shows. */
  shownState: ChallengeState
  /** A swipe has brought another column into view. */
  onShow: (state: ChallengeState) => void
  /** Whether a card is being dragged. */
  isHeld: boolean
  /** The state that the keyboard holds a card over. */
  keyboardTarget?: ChallengeState
  /** The columns. */
  children: ReactNode
}

/** The columns side by side. A phone shows one at a time and swipes between them. */
export function ColumnScroller({
  shownState,
  onShow,
  isHeld,
  keyboardTarget,
  children,
}: Props) {
  const text = useText()
  const columns = useRef<HTMLElement>(null)
  const scrollsSideways = useOverflow(columns, "width")
  const isRestored = useKeptScroll(columns, "columns")
  const events = useColumnPosition(columns, {
    shownState,
    onShow,
    isHeld,
    isRestored,
  })
  const isPhone = useIsPhone()

  // The arrow keys reach columns that are scrolled out of view.
  useEffect(() => {
    // A phone shows the target on its tabs.
    if (!keyboardTarget || isPhone) return
    columns.current
      ?.querySelector(`[data-drop-state="${keyboardTarget}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [keyboardTarget, isPhone])

  return (
    // Cards would cover a ring that the scrolled section draws itself.
    <div className="relative flex min-h-0 flex-1 after:pointer-events-none after:absolute after:inset-0 after:border-ring has-[>:focus-visible]:after:border-2 -mx-4">
      <section
        ref={columns}
        aria-label={text.board}
        tabIndex={scrollsSideways ? 0 : undefined}
        data-drag-scroll
        // A card let go of anywhere on a phone's board goes to the column in view.
        data-drop-state={isPhone ? shownState : undefined}
        data-turns-at-edge={isPhone || undefined}
        {...events}
        className={cn(
          "max-md:no-scrollbar flex min-w-0 flex-1 overflow-x-auto outline-none max-md:overscroll-x-contain md:scroll-px-4 md:px-4",
          isHeld
            ? "max-md:overflow-x-hidden"
            : // Snapping would undo the scrolling of a drag.
              "max-md:snap-x max-md:snap-mandatory md:pointer-coarse:snap-x md:pointer-coarse:snap-mandatory"
        )}
      >
        {children}
      </section>
    </div>
  )
}
