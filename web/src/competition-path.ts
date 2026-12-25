import type { Competition } from "@/api"

/** The board is the page without a name. */
export type CompetitionPage =
  "" | "dashboard" | "information" | "ctfd" | "ctfd/edit"

export function competitionPath(
  { id }: Pick<Competition, "id">,
  page: CompetitionPage = ""
) {
  const board = `/competitions/${id}`
  return page ? `${board}/${page}` : board
}
