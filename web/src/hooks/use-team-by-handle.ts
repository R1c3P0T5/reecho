import { useLocation } from "react-router"

import type { Membership } from "@/api"
import { useCorrectAddress } from "@/hooks/use-correct-address"
import { useShownTeam } from "@/hooks/use-shown-team"
import { useStartPageWithoutTeam } from "@/hooks/use-start-page-without-team"

/** Keeps a team on the page when its handle changes, and corrects the URL. */
export function useTeamByHandle(
  teams: Membership[],
  handle: string,
  pathOf: (handle: string) => string
) {
  const { pathname } = useLocation()
  const { team, isRenamed, teamId } = useShownTeam(teams, handle)

  useStartPageWithoutTeam(teams, teamId)
  useCorrectAddress(team && isRenamed ? pathOf(team.handle) : pathname)

  return team
}
