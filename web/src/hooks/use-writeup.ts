import { useCallback } from "react"

import { getWriteup, saveWriteup } from "@/api"
import { useLoaded } from "@/hooks/use-loaded"
import { useMatchingTeamEvents } from "@/hooks/use-team-events"

/** The writeup of a challenge, which follows the saves of others. */
export function useWriteup(challengeId: string, teamId: string) {
  const control = useLoaded(getWriteup, challengeId)
  const { refresh, change } = control
  useMatchingTeamEvents(
    teamId,
    (event) =>
      event.type === "writeup_updated" && event.challenge === challengeId,
    refresh
  )
  const save = useCallback(
    async (version: number, text: string) => {
      await change(saveWriteup(challengeId, version, text), (_, saved) => saved)
    },
    [challengeId, change]
  )
  return { ...control, save }
}
