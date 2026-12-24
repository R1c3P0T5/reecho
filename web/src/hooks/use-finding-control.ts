import { createContext, useContext } from "react"

import type { Finding, FullChallenge } from "@/api"

/** What the actions of a finding can ask for. */
export type FindingControl = {
  challenge: FullChallenge
  edit: (finding: Finding) => void
}

export const FindingControlContext = createContext<FindingControl | null>(null)

export function useFindingControl() {
  const control = useContext(FindingControlContext)
  if (!control) throw new Error("no FindingControls above")
  return control
}
