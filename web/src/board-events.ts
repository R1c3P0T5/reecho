import type { FullChallenge } from "@/api"
import type { TeamEvent, TeamEventType } from "@/team-streams"

/** They name no competition, but end claims and assignments. */
const memberEvents: readonly TeamEventType[] = [
  "member_changed",
  "agent_revoked",
]

/** They change what is written about a challenge, and restart the claim of their author. */
const writingEvents: readonly TeamEventType[] = [
  "finding_added",
  "finding_edited",
  "finding_judged",
  "verdict_undone",
  "commented",
  "flag_added",
  "flag_judged",
  "attachment_added",
  "writeup_updated",
]

// Any other type counts, because a newer server can send one that is not known here.

export const changesBoard = (event: TeamEvent, competitionId: string) =>
  event.competition === competitionId || memberEvents.includes(event.type)

/** The points of many challenges change in one event, which names none of them. */
export const changesChallenge = (
  event: TeamEvent,
  { id, competition }: Pick<FullChallenge, "id" | "competition">
) =>
  event.challenge === id ||
  (event.type === "points_changed" && event.competition === competition) ||
  memberEvents.includes(event.type)

/** Whether an event can change the competition, its challenges or what the user works on. */
export const changesOwnWork = (
  event: TeamEvent,
  competitionId: string,
  userId: string
) =>
  changesBoard(event, competitionId) &&
  (!writingEvents.includes(event.type) || event.actor?.user.id === userId)
