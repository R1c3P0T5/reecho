import type { ChallengeState, Claim } from "@/api"
import type { ClaimLook } from "@/claim-look"

/** A claim as a block in the time rows. */
export type TimedClaim = {
  claim: Pick<Claim, "id" | "minutes" | "expires_at">
  start: number
  /** When it ended or will run out. */
  end: number
  isRunning: boolean
  /** The state of the challenge. */
  state: ChallengeState
  look: ClaimLook
  /** Where the rows show the work of more than one challenge. */
  category?: string
  title: string
  /** The client that works, where the row is that of its owner. */
  clientName?: string
  /** Further lines about the work, after its time. */
  details: string[]
  /** The address of the challenge, where the page is not about it. */
  to?: string
  /** Lets a block take the focus. */
  elementId?: string
}

export function timesOfClaim(
  claim: Pick<Claim, "started_at" | "expires_at" | "ended_at">,
  now: number
) {
  const end = Date.parse(claim.ended_at ?? claim.expires_at)
  return {
    start: Date.parse(claim.started_at),
    end,
    isRunning: !claim.ended_at && end > now,
  }
}
