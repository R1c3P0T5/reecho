import {
  type Announcement,
  type AnnouncementDetails,
  addAnnouncement,
  deleteAnnouncement,
  editAnnouncement,
  getAnnouncements,
  isOutdated,
} from "@/api"
import { covers, useLoaded } from "@/hooks/use-loaded"
import { useTeamEvents } from "@/hooks/use-team-events"
import type { TeamEventType } from "@/team-streams"

const announcementEvents: readonly TeamEventType[] = [
  "announcement_added",
  "announcement_edited",
  "announcement_deleted",
  // The team gets those of a platform whose connection is removed.
  "platform_connection_changed",
  // It takes the links to it along.
  "challenge_deleted",
]

export function useAnnouncements(competitionId: string, teamId: string) {
  const { loaded, refreshFailure, refresh, retry, change } = useLoaded(
    getAnnouncements,
    competitionId
  )
  useTeamEvents(teamId, announcementEvents, refresh, (seq) =>
    covers(loaded, seq)
  )

  const changeList = <Answer>(
    request: Promise<Answer>,
    apply: (announcements: Announcement[], answer: Answer) => Announcement[]
  ) =>
    change(request, (list, answer) => ({
      ...list,
      announcements: apply(list.announcements, answer),
    }))

  const add = (details: AnnouncementDetails) =>
    changeList(addAnnouncement(competitionId, details), (all, added) => [
      added,
      ...all,
    ])

  async function edit(
    id: string,
    version: number,
    changes: Partial<AnnouncementDetails>
  ) {
    try {
      await changeList(editAnnouncement(id, version, changes), (all, edited) =>
        all.map((each) => (each.id === id ? edited : each))
      )
    } catch (error) {
      if (isOutdated(error)) await refresh()
      throw error
    }
  }

  async function remove(id: string) {
    await changeList(deleteAnnouncement(id), (all) =>
      all.filter((each) => each.id !== id)
    )
  }

  return { loaded, refreshFailure, refresh, retry, add, edit, remove }
}
