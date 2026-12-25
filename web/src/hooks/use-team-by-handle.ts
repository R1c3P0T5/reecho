import { useState } from "react"
import { useLocation } from "react-router"

import type { Membership } from "@/api"
import { useCorrectAddress } from "@/hooks/use-correct-address"
import { useStartPageWithoutTeam } from "@/hooks/use-start-page-without-team"
import { isSameHandle } from "@/team-handle"

/** Keeps a team on the page when its handle changes, and corrects the URL. */
export function useTeamByHandle(
  teams: Membership[],
  handle: string,
  pathOf: (handle: string) => string
) {
  const { pathname, state } = useLocation()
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

  useStartPageWithoutTeam(
    teams,
    current?.id ?? (shown.handle === handle ? shown.teamId : undefined)
  )
  useCorrectAddress(renamed ? pathOf(renamed.handle) : pathname)

  return current ?? renamed
}
