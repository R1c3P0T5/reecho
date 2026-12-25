import { createContext, useContext } from "react"

import type { FullChallenge } from "@/api"

/** The challenge that the texts below belong to. */
export const ChallengeInView = createContext<FullChallenge | undefined>(
  undefined
)

export const useChallengeInView = () => useContext(ChallengeInView)
