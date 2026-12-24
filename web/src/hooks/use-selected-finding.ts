import { useEffect } from "react"
import { useLocation } from "react-router"

import type { Finding } from "@/api"
import { findingElementId } from "@/findings"

/** The finding that the URL names, such as #3. Brings it into view, so that the list must show it. */
export function useSelectedFinding(findings: Finding[]) {
  const { hash, key } = useLocation()
  const selected = findings.find(({ number }) => hash === `#${number}`)?.number

  // biome-ignore lint/correctness/useExhaustiveDependencies: following the same link again brings it back into view
  useEffect(() => {
    if (selected === undefined) return
    const element = document.getElementById(findingElementId(selected))
    element?.scrollIntoView({
      block: element.offsetHeight > innerHeight / 2 ? "start" : "center",
    })
    element?.focus({ preventScroll: true })
  }, [selected, key])

  return selected
}
