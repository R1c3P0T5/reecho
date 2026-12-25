import { useEffect, useRef } from "react"
import { useNavigate } from "react-router"

import type { Membership } from "@/api"

/** Leaves the page of a team that the user was in and no longer is. */
export function useStartPageWithoutTeam(teams: Membership[], teamId?: string) {
  const navigate = useNavigate()
  const seenTeamId = useRef<string>(undefined)
  const isMember = teams.some(({ id }) => id === teamId)

  useEffect(() => {
    if (!teamId) return
    if (isMember) seenTeamId.current = teamId
    else if (seenTeamId.current === teamId) navigate("/", { replace: true })
  }, [teamId, isMember, navigate])
}
