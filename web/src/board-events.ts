import type { TeamEvent, TeamEventType } from "@/team-streams"

/** They name no competition, but end claims and assignments. */
const memberEvents: readonly TeamEventType[] = [
  "member_changed",
  "agent_revoked",
]

/** They change nothing of a challenge but its state, its people and what is written about it. */
const progressEvents: readonly TeamEventType[] = [
  "challenge_moved",
  "assigned",
  "unassigned",
  "claimed",
  "claim_renewed",
  "claim_released",
  "claim_expired",
  "finding_added",
  "finding_edited",
  "finding_judged",
  "verdict_undone",
  "commented",
  "flag_added",
  "flag_judged",
]

// Any other type counts, because a newer server can send one that is not known here.

export const changesBoard = (event: TeamEvent, competitionId: string) =>
  event.competition === competitionId || memberEvents.includes(event.type)

export const changesChallenge = (event: TeamEvent, challengeId: string) =>
  event.challenge === challengeId || memberEvents.includes(event.type)

/** Whether an event can change the competition or the details of its challenges. */
export const changesDetails = (event: TeamEvent, competitionId: string) =>
  event.competition === competitionId && !progressEvents.includes(event.type)
