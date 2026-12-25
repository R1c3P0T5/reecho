import { createContext, useContext } from "react"

import type { Challenge, Claim } from "@/api"

/** Where the focus goes, when what held it is gone. */
export type ElementToFocus = () => HTMLElement | null

export type StartOptions = {
  /** The number of the finding to work on. */
  finding?: number
  elementToFocus?: ElementToFocus
}

/** What the page can do about the work on a challenge. */
export type ClaimControl = {
  start: (challenge: Challenge, options?: StartOptions) => Promise<void>
  renew: (challenge: Challenge, claim: Claim) => void
  release: (
    challenge: Challenge,
    claim: Claim,
    elementToFocus?: ElementToFocus
  ) => Promise<void>
  /** Says what the viewer's running work is about. */
  writeNote: (challenge: Challenge, note: string) => Promise<void>
  /** Tells what came of work that has ended. */
  report: (challenge: Challenge, claim: Claim, result: string) => Promise<void>
}

export const ClaimControlContext = createContext<ClaimControl | null>(null)

export function useClaimControl() {
  const control = useContext(ClaimControlContext)
  if (!control) throw new Error("no ClaimControls above")
  return control
}
