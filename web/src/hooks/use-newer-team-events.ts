import { useCallback, useRef, useState } from "react"

import type { TeamEvent } from "@/api"
import { useRetry } from "@/hooks/use-retry"
import { useTeamEvents } from "@/hooks/use-team-events"
import { type LoadedTeamActivity, loadEventsAfter } from "@/team-activity"

const activityEvents = [
  "team_changed",
  "member_changed",
  // Refreshes the member cards. The activity does not list it.
  "member_profile_changed",
  "invite_added",
  "invite_deleted",
  "competition_changed",
  "token_added",
  "token_revoked",
  "platform_connection_changed",
  "platform_sync_requested",
  "announcement_added",
  "announcement_edited",
  "announcement_deleted",
  "platform_account_changed",
] as const

/** Gives the events of the team since the activity was loaded, newest first. */
export function useNewerTeamEvents(
  teamId: string,
  { cursor, names }: LoadedTeamActivity
) {
  const [newer, setNewer] = useState<TeamEvent[]>([])
  const last = useRef(cursor)

  const loadNewer = useCallback(async () => {
    const since = last.current
    const loaded = await loadEventsAfter(teamId, since, names)
    // A retry and a new event can load the same events.
    if (last.current !== since) return
    last.current = loaded.cursor
    setNewer((current) => [...loaded.events, ...current])
  }, [teamId, names])

  const covers = (seq: number) => last.current >= seq
  useTeamEvents(teamId, activityEvents, useRetry(loadNewer), covers)
  // The page can refresh the activity, which then has some of them.
  return newer.filter(({ seq }) => seq > cursor)
}
