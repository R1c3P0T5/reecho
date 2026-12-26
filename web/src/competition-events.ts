/** The events that change a competition or the progress of its challenges. */
export const competitionProgressEvents = [
  "competition_changed",
  // A removed member's claims end with the membership.
  "member_changed",
  "challenge_added",
  "challenge_moved",
  "challenge_deleted",
  "challenges_imported",
  "challenge_linked",
  "challenge_unlinked",
  "points_changed",
  "flag_added",
  "flag_judged",
  "writeup_updated",
  "writeup_completed",
  "writeup_reopened",
  "claimed",
  "claim_released",
  "claim_expired",
] as const
