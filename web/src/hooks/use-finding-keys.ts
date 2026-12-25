import { useEffect } from "react"
import { useLocation, useNavigate, useNavigation } from "react-router"

import type { Finding } from "@/api"
import { findingsHeadingId } from "@/findings"
import { useStableCallback } from "@/hooks/use-stable-callback"

const steps: Partial<Record<string, number>> = { j: 1, k: -1 }

function isTyping({ target }: KeyboardEvent) {
  return (
    target instanceof Element &&
    target.closest(
      "input, textarea, [contenteditable], [role=dialog], [role=menu]"
    ) !== null
  )
}

/** The keys j and k select the next and the previous finding. */
export function useFindingKeys(shown: Finding[], selected?: number) {
  const { search, state } = useLocation()
  const navigate = useNavigate()
  const isNavigating = useNavigation().state !== "idle"

  const step = useStableCallback((event: KeyboardEvent) => {
    const by = steps[event.key]
    if (!by || event.metaKey || event.ctrlKey || event.altKey) return
    if (isNavigating || isTyping(event) || shown.length === 0) return
    // Another tab hides the list.
    if (!document.getElementById(findingsHeadingId)?.checkVisibility()) return
    const at = shown.findIndex(({ number }) => number === selected)
    const next = at < 0 ? 0 : Math.min(Math.max(at + by, 0), shown.length - 1)
    navigate(
      { search, hash: `#${shown[next].number}` },
      { state, replace: true }
    )
  })
  useEffect(() => {
    addEventListener("keydown", step)
    return () => removeEventListener("keydown", step)
  }, [step])
}
