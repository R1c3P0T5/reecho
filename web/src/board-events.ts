import type { FullChallenge } from "@/api"
import type { TeamEvent, TeamEventType } from "@/team-streams"

/** They name no competition, but end claims and assignments. */
const memberEvents: readonly TeamEventType[] = [
  "member_changed",
  "token_revoked",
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

/** A sync names the competition alone too. */
export const changesCompetition = (event: TeamEvent, competitionId: string) =>
  changesBoard(event, competitionId) && !event.challenge
