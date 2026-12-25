import { useCallback } from "react"

import { getWriteup, saveWriteup } from "@/api"
import { useLastLoaded } from "@/hooks/use-last-loaded"
import { useLoaded } from "@/hooks/use-loaded"
import { useMatchingTeamEvents } from "@/hooks/use-team-events"

export const loadCurrentWriteup = (challengeId: string) =>
  getWriteup(challengeId)

/** The writeup of a challenge, which follows the saves of others. */
export function useWriteup(challengeId: string, teamId: string) {
  const control = useLoaded(loadCurrentWriteup, challengeId)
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
  // Someone may be reading or editing it, so it stays on the page.
  const loaded = useLastLoaded(control.loaded)

  return { ...control, loaded, save }
}
