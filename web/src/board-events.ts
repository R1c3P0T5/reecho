/** The events that can change the board or a challenge on it. */
export const boardEvents = [
  "competition_changed",
  "challenge_added",
  "challenge_updated",
  "challenge_moved",
  "challenge_deleted",
  "assigned",
  "unassigned",
  "member_changed",
  "claimed",
  "claim_renewed",
  "claim_released",
  "claim_expired",
  "agent_revoked",
  // These restart the claim of their author.
  "finding_added",
  "finding_edited",
  "finding_judged",
  "verdict_undone",
  "commented",
] as const

/** The events that can change the competition or the details of its challenges. */
export const competitionEvents = [
  "competition_changed",
  "challenge_added",
  "challenge_updated",
  "challenge_deleted",
] as const
