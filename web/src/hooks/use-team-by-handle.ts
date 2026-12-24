import { useEffect, useState } from "react"
import { useLocation, useNavigate } from "react-router"

import type { Membership } from "@/api"
import { isSameHandle, teamSettingsPath } from "@/team-handle"

/** Keeps the settings of a team on the page when its handle changes, and corrects the address. */
export function useTeamByHandle(teams: Membership[], handle: string) {
  const navigate = useNavigate()
  const { key, state } = useLocation()
  const pageKey = state?.pageKey ?? key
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

  const newHandle = renamed?.handle
  useEffect(() => {
    if (!newHandle) return
    navigate(teamSettingsPath(newHandle), {
      replace: true,
      state: { pageKey },
    })
  }, [newHandle, navigate, pageKey])

  return current ?? renamed
}
