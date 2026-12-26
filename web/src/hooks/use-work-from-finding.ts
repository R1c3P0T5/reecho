import { useState } from "react"

import { isUser } from "@/actors"
import { type Claim, type Finding, getChallenge } from "@/api"
import { useViewer } from "@/hooks/use-viewer"

/** Work of the viewer that a finding has started. */
export type WorkFromFinding = { claimId: string; finding: number }

/** Adding a finding can start work, which the answer does not tell. */
export function useWorkFromFinding(challengeId: string) {
  const viewer = useViewer()
  const [started, setStarted] = useState<WorkFromFinding>()

  /** `known` are the claims from before the request, because a live update can come before its answer. */
  async function find(finding: Finding, known: Claim[]) {
    const { claims } = await getChallenge(challengeId)
    const claim = claims.find(
      ({ id, actor, started_at }) =>
        isUser(actor, viewer.id) &&
        // One transaction writes both, at one time.
        started_at === finding.at &&
        !known.some((earlier) => earlier.id === id)
    )
    if (claim) setStarted({ claimId: claim.id, finding: finding.number })
    return claim
  }

  return { started, find, dismiss: () => setStarted(undefined) }
}
