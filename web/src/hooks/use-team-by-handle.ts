import { useEffect, useState } from "react"
import { useLocation, useNavigate } from "react-router"

import type { Membership } from "@/api"
import { isSameHandle } from "@/team-handle"

/** Keeps a team on the page when its handle changes, and corrects the URL. */
export function useTeamByHandle(
  teams: Membership[],
  handle: string,
  pathOf: (handle: string) => string
) {
  const navigate = useNavigate()
  const { pathname, state } = useLocation()
  const pageKey = state?.pageKey ?? pathname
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
    navigate(pathOf(newHandle), { replace: true, state: { pageKey } })
  }, [newHandle, navigate, pathOf, pageKey])

  return current ?? renamed
}
