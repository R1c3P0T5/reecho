import { CircleCheckIcon, CircleIcon, CircleSlashIcon } from "lucide-react"

import type { CloseReason, Finding, FindingStatus } from "@/api"
import { effectiveVerdict } from "@/findings"

const undoWindowMs = 10 * 60_000

/** What someone can decide about a finding. */
export type Judgement = "confirm" | "overturn" | "reopen" | "close"

export const judgementsOf: Record<Finding["status"], Judgement[]> = {
  open: ["confirm", "close"],
  confirmed: ["overturn"],
  closed: ["reopen"],
}

/** Those of the status that the finding gets. */
export const judgementIcons = {
  confirm: CircleCheckIcon,
  overturn: CircleIcon,
  reopen: CircleIcon,
  close: CircleSlashIcon,
}

export const statusAfter = {
  confirm: "confirmed",
  overturn: "open",
  reopen: "open",
  close: "closed",
} as const

/** Whether the server lets the actor of a verdict take it back: for a while, and as the last change of the finding. */
export function canUndo(
  { version, verdicts, comments }: Finding,
  judgedVersion: number,
  now: number
) {
  const verdict = verdicts.find((each) => each.version === judgedVersion)
  if (!verdict || version !== judgedVersion) return false
  const at = Date.parse(verdict.at)
  return (
    now - at < undoWindowMs &&
    comments.every((comment) => Date.parse(comment.at) <= at)
  )
}

/** A finding that is a duplicate itself cannot be the original of another one. */
export const possibleOriginals = (finding: Finding, findings: Finding[]) =>
  findings.filter(
    ({ number, status, verdicts }) =>
      number !== finding.number &&
      (status !== "closed" ||
        effectiveVerdict(verdicts)?.reason !== "duplicate")
  )

/** Names what a verdict did, from the statuses before and after it. */
export function judgementOf({
  from,
  to,
  reason,
}: {
  from: FindingStatus
  to: FindingStatus
  reason?: CloseReason
}) {
  if (to === "confirmed") return to
  return reason ?? (from === "confirmed" ? "overturned" : "reopened")
}
