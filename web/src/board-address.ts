import type { Location } from "react-router"

import type { Competition } from "@/api"
import { competitionPath } from "@/competition-path"

/** Goes with a link from the board, so that the way back keeps the filters. */
export const fromBoard = ({ search }: Location) => ({ boardSearch: search })

/** The board as the link to this page left it. */
export function boardAddress(
  competition: Pick<Competition, "id" | "team" | "handle">,
  { state }: Location
) {
  return `${competitionPath(competition)}${state?.boardSearch ?? ""}`
}
