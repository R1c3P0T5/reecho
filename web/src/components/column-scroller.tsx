import { cn } from "cn"
import { type ReactNode, useEffect, useRef } from "react"

import type { ChallengeState } from "@/api"
import { useKeptScroll } from "@/hooks/use-kept-scroll"
import { useOverflow } from "@/hooks/use-overflow"
import { useText } from "@/i18n/language"

type Props = {
  /** Whether a card is being dragged. */
  isHeld: boolean
  /** The state that the keyboard holds a card over. */
  keyboardTarget?: ChallengeState
  /** The columns. */
  children: ReactNode
}

export function ColumnScroller({ isHeld, keyboardTarget, children }: Props) {
  const text = useText()
  const columns = useRef<HTMLElement>(null)
  const scrollsSideways = useOverflow(columns, "width")
  useKeptScroll(columns, "columns")

  // The arrow keys reach columns that are scrolled out of view.
  useEffect(() => {
    if (!keyboardTarget) return
    columns.current
      ?.querySelector(`[data-drop-state="${keyboardTarget}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [keyboardTarget])

  return (
    // Cards would cover a ring that the scrolled section draws itself.
    <div className="relative flex min-h-0 flex-1 after:pointer-events-none after:absolute after:inset-0 after:border-ring has-[>:focus-visible]:after:border-2 md:-mx-4">
      <section
        ref={columns}
        aria-label={text.board}
        tabIndex={scrollsSideways ? 0 : undefined}
        data-drag-scroll
        className={cn(
          "flex min-w-0 flex-1 outline-none md:scroll-px-4 md:overflow-x-auto md:px-4",
          // Snapping would undo the scrolling of a drag.
          !isHeld && "md:pointer-coarse:snap-x md:pointer-coarse:snap-mandatory"
        )}
      >
        {children}
      </section>
    </div>
  )
}
