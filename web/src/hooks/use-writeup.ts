import { useCallback } from "react"

import {
  completeWriteup,
  getWriteup,
  reopenWriteup,
  saveWriteup,
  type Writeup,
  type WriteupCompletion,
} from "@/api"
import { useLastLoaded } from "@/hooks/use-last-loaded"
import { useLoaded } from "@/hooks/use-loaded"
import { useMatchingTeamEvents } from "@/hooks/use-team-events"

const withCompletion = (
  writeup: Writeup,
  { completed }: { completed: WriteupCompletion | null }
) => ({ ...writeup, completed })

const changes = ["writeup_updated", "writeup_completed", "writeup_reopened"]

export const loadCurrentWriteup = (challengeId: string) =>
  getWriteup(challengeId)

/** The writeup of a challenge, which follows the saves and marks of others. */
export function useWriteup(challengeId: string, teamId: string) {
  const control = useLoaded(loadCurrentWriteup, challengeId)
  const { refresh, change } = control
  useMatchingTeamEvents(
    teamId,
    (event) => changes.includes(event.type) && event.challenge === challengeId,
    refresh
  )
  const save = useCallback(
    async (version: number, text: string) => {
      await change(saveWriteup(challengeId, version, text), (_, saved) => saved)
    },
    [challengeId, change]
  )
  const complete = useCallback(
    async (version: number) => {
      await change(completeWriteup(challengeId, version), withCompletion)
    },
    [challengeId, change]
  )
  const reopen = useCallback(async () => {
    await change(reopenWriteup(challengeId), withCompletion)
  }, [challengeId, change])
  // Someone may be reading or editing it, so it stays on the page.
  const loaded = useLastLoaded(control.loaded)

  return { ...control, loaded, save, complete, reopen }
}
