import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"

import type { ChallengeState } from "@/api"
import {
  collapsedColumns,
  subscribeToCollapsedColumns,
  toggleColumn,
} from "@/collapsed-columns"

/** The button that collapses the column, or expands it. */
export const collapseButtonId = (state: ChallengeState) => `collapse-${state}`

/** A column that `isUnmatched` by a filter is collapsed, whatever the saved choice is. */
export function useColumnCollapse(
  isUnmatched: (state: ChallengeState) => boolean
) {
  const collapsed = useSyncExternalStore(
    subscribeToCollapsedColumns,
    collapsedColumns
  )
  const [openedUnmatched, setOpenedUnmatched] = useState<
    readonly ChallengeState[]
  >([])
  const toggled = useRef<ChallengeState>(undefined)

  // The collapsed and the open column each render their own button.
  useLayoutEffect(() => {
    if (!toggled.current) return
    const button = document.getElementById(collapseButtonId(toggled.current))
    toggled.current = undefined
    button?.focus({ preventScroll: true })
    button
      ?.closest("[data-drop-state]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" })
  })

  return {
    isCollapsed: (state: ChallengeState) =>
      isUnmatched(state)
        ? !openedUnmatched.includes(state)
        : collapsed.includes(state),
    toggle: (state: ChallengeState) => {
      toggled.current = state
      if (!isUnmatched(state)) return toggleColumn(state)
      setOpenedUnmatched((opened) =>
        opened.includes(state)
          ? opened.filter((each) => each !== state)
          : [...opened, state]
      )
    },
  }
}
