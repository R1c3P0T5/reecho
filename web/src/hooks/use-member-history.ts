import { useCallback } from "react"

import { getMemberHistory } from "@/api"
import { useLoaded } from "@/hooks/use-loaded"
import { useMatchingTeamEvents } from "@/hooks/use-team-events"
import type { TeamEvent, TeamEventType } from "@/team-streams"

/** The events that can change who solved a challenge, what it is, or its writeup. */
const historyEvents: TeamEventType[] = [
  "challenge_updated",
  "challenge_moved",
  "challenge_deleted",
  "points_changed",
  "flag_added",
  "flag_judged",
  "solvers_changed",
  "platform_account_changed",
  "writeup_updated",
  "writeup_completed",
  "writeup_reopened",
  "writeup_author_changed",
  "competition_changed",
]

export function useMemberHistory(teamId: string, userId: string) {
  const { loaded, refresh, retry } = useLoaded(
    getMemberHistory,
    `${teamId}/members/${userId}`
  )
  const matches = useCallback(
    ({ type, actor }: TeamEvent) =>
      historyEvents.includes(type) ||
      // A first claim adds its competition.
      (type === "claimed" && actor?.user?.id === userId),
    [userId]
  )
  useMatchingTeamEvents(teamId, matches, refresh)
  return { loaded, retry }
}
