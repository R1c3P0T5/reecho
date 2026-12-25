import { useContext } from "react"

import type { BoardChallenge } from "@/api"
import { CompetitionContext } from "@/hooks/use-competition"

const none: readonly BoardChallenge[] = []

/** The challenges of the competition of the page. Outside a competition, there are none. */
export function useBoardChallenges(): readonly BoardChallenge[] {
  const loaded = useContext(CompetitionContext)?.board.loaded
  return loaded?.state === "loaded" ? loaded.value.challenges : none
}
