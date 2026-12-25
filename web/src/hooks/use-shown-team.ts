import { useState } from "react"
import { useLocation } from "react-router"

import type { Membership } from "@/api"
import { isSameHandle } from "@/team-handle"

/** Finds the team that the URL names, also while its handle changes. */
export function useShownTeam(teams: Membership[], handle: string) {
  const { state } = useLocation()
  const [shown, setShown] = useState({ handle: "", teamId: "" })

  const withId = (id?: string) => teams.find((team) => team.id === id)
  const current =
    teams.find((team) => isSameHandle(team.handle, handle)) ??
    // Right after an edit, the teams known here still have the old handle.
    withId(state?.editedTeamId)
  const renamed =
    current || shown.handle !== handle ? undefined : withId(shown.teamId)

  if (current && (shown.handle !== handle || shown.teamId !== current.id)) {
    setShown({ handle, teamId: current.id })
  }

  return {
    team: current ?? renamed,
    isRenamed: renamed !== undefined,
    /** Set also once the user is no longer in the team. */
    teamId: current?.id ?? (shown.handle === handle ? shown.teamId : undefined),
  }
}
