import { useLayoutEffect, useRef, useSyncExternalStore } from "react"

import type { ChallengeState } from "@/api"
import {
  collapsedColumns,
  subscribeToCollapsedColumns,
  toggleColumn,
} from "@/collapsed-columns"

/** The button that collapses the column, or expands it. */
export const collapseButtonId = (state: ChallengeState) => `collapse-${state}`

export function useColumnCollapse() {
  const collapsed = useSyncExternalStore(
    subscribeToCollapsedColumns,
    collapsedColumns
  )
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
    isCollapsed: (state: ChallengeState) => collapsed.includes(state),
    toggle: (state: ChallengeState) => {
      toggled.current = state
      toggleColumn(state)
    },
  }
}
