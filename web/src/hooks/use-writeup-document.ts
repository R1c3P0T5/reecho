import { getWriteupDocument } from "@/api"
import { changesBoard } from "@/board-events"
import { useLastLoaded } from "@/hooks/use-last-loaded"
import { useLoaded } from "@/hooks/use-loaded"
import { useMatchingTeamEvents } from "@/hooks/use-team-events"

/** The collected writeups of a competition, which follow what the team changes. */
export function useWriteupDocument(competitionId: string, teamId: string) {
  const control = useLoaded(getWriteupDocument, competitionId)
  const { refresh } = control
  useMatchingTeamEvents(
    teamId,
    (event) => changesBoard(event, competitionId),
    refresh
  )
  // Someone may be reading it, so it stays on the page.
  const loaded = useLastLoaded(control.loaded)
  return { ...control, loaded }
}
