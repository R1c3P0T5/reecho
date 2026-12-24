import { useState } from "react"

import type { Challenge, ChallengeState } from "@/api"

/** Work in progress first. */
const openingStates: ChallengeState[] = ["doing", "stuck", "review", "open"]

/** Which columns are visible: a phone has room for one, and some columns are collapsed. */
export function useBoardView(challenges: Challenge[]) {
  const [chosenState, setChosenState] = useState<ChallengeState>()
  const [followedId, setFollowedId] = useState<string>()
  const [foldedStates, setFoldedStates] = useState<ChallengeState[]>(["closed"])

  // Chosen once, so that the column does not change when it runs empty.
  if (!chosenState && challenges.length > 0) {
    setChosenState(
      openingStates.find((state) =>
        challenges.some((challenge) => challenge.state === state)
      ) ?? "doing"
    )
  }

  function fold(state: ChallengeState) {
    setFoldedStates((all) => [...all, state])
  }

  function unfold(state: ChallengeState) {
    setFoldedStates((all) => all.filter((each) => each !== state))
  }

  function show(state: ChallengeState) {
    setFollowedId(undefined)
    setChosenState(state)
    unfold(state)
  }

  const followed = challenges.find(({ id }) => id === followedId)
  return {
    shownState: followed?.state ?? chosenState ?? "doing",
    show,
    /** Shows whichever column the challenge is in, until show(). */
    follow: setFollowedId,
    foldedStates,
    fold,
    unfold,
  }
}

export type BoardView = ReturnType<typeof useBoardView>
