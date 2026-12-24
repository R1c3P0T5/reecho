import { createContext, useContext } from "react"

import type { Finding, FullChallenge } from "@/api"
import type { Judgement } from "@/judgements"

/** What the actions of a finding can ask for. */
export type FindingControl = {
  challenge: FullChallenge
  /** The finding whose verdict the user can still take back. */
  judgedNumber?: number
  edit: (finding: Finding) => void
  judge: (finding: Finding, judgement: Judgement) => void
}

export const FindingControlContext = createContext<FindingControl | null>(null)

export function useFindingControl() {
  const control = useContext(FindingControlContext)
  if (!control) throw new Error("no FindingControls above")
  return control
}
