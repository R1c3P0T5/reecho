import { getChallenge } from "@/api"
import { useLoaded } from "@/hooks/use-loaded"

const load = async (challengeId: string) =>
  (await getChallenge(challengeId)).findings

/** The findings of a challenge, which the board does not have. */
export const useFindings = (challengeId: string) => useLoaded(load, challengeId)
