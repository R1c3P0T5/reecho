import { useEffect } from "react"
import { useNavigate } from "react-router"

import { type Board, getTeam, isGone, type Membership } from "@/api"
import type { Loaded } from "@/loaded"
import { teamPath } from "@/team-handle"

/**
 * Leaves the pages of a competition that was there and is gone, as after a deletion by someone else.
 * `team` is the team of the competition, unset until it was shown.
 */
export function useTeamPageOnDeletion(
  board: Loaded<Board>,
  team: Membership | undefined
) {
  const navigate = useNavigate()
  const isDeleted = board.state === "failed" && isGone(board.failure)
  const teamId = team?.id

  useEffect(() => {
    if (!isDeleted || !teamId) return
    let isCurrent = true
    // The team can be gone too, while the teams of the user still hold it.
    getTeam(teamId)
      .then(
        ({ handle }) => teamPath(handle),
        () => "/"
      )
      .then((path) => {
        if (isCurrent) navigate(path, { replace: true })
      })
    return () => {
      isCurrent = false
    }
  }, [isDeleted, teamId, navigate])
}
