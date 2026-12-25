import { useEffect } from "react"
import { matchPath, useLocation } from "react-router"

import type { BoardCompetition } from "@/api"
import { competitionPath } from "@/competition-path"
import { useCorrectAddress } from "@/hooks/use-correct-address"
import { rememberVisit } from "@/known-competitions"

const pathPatterns = [
  "/teams/:handle/competitions/:competition/*",
  "/competitions/:competition/*",
]

/** Keeps a page of the competition under its current handles, also one that was opened by ID. */
export function useCompetitionAddress(competition: BoardCompetition) {
  const { pathname } = useLocation()
  const match = pathPatterns
    .map((pattern) => matchPath(pattern, pathname))
    .find(Boolean)

  const { handle: teamHandle, competition: handle } = match?.params ?? {}
  useEffect(() => {
    // An address by ID names no team.
    if (teamHandle && handle) rememberVisit(teamHandle, handle, competition.id)
  }, [teamHandle, handle, competition.id])

  // Pages of a challenge keep their address.
  useCorrectAddress(
    match ? competitionPath(competition, match.params["*"]) : pathname
  )
}
