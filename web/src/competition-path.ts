import type { Competition } from "@/api"
import { sessionUser } from "@/session-user"

/** By ID for a team that the user is not known to be in. */
export function competitionPath(
  { id, team, handle }: Pick<Competition, "id" | "team" | "handle">,
  page = ""
) {
  const teamHandle = sessionUser()?.teams.find(
    (each) => each.id === team
  )?.handle
  const board = teamHandle
    ? `/teams/${teamHandle}/competitions/${handle}`
    : `/competitions/${id}`
  return page ? `${board}/${page}` : board
}
