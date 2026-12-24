import { createContext, useContext } from "react"

import type { Challenge, Claim } from "@/api"

/** Where the focus goes when the dialog closes. Without an element it returns to where it was. */
export type ElementToFocus = () => HTMLElement | null

/** What the menu of a challenge can do about the work on it. */
export type ClaimControl = {
  /** Asks what the user works on, and for how long. */
  openClaimDialog: (
    challenge: Challenge,
    elementToFocus?: ElementToFocus
  ) => void
  renew: (challenge: Challenge, claim: Claim) => void
  release: (challenge: Challenge, claim: Claim) => void
}

export const ClaimControlContext = createContext<ClaimControl | null>(null)

export function useClaimControl() {
  const control = useContext(ClaimControlContext)
  if (!control) throw new Error("no ClaimControls above")
  return control
}
