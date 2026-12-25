import { useState } from "react"

import type { Announcement } from "@/api"

type Edited = { competitionId: string; announcement: Announcement }

/**
 * Keeps each announcement with an open form in the list until the form closes,
 * so that the input stays when someone else deletes it.
 */
export function useEditedAnnouncements(competitionId: string) {
  const [edited, setEdited] = useState<readonly Edited[]>([])
  const open = edited.filter((each) => each.competitionId === competitionId)
  const isOpen = (id: string) =>
    open.some(({ announcement }) => announcement.id === id)

  /** The list with those that are gone from it, newest first. */
  function withEdited(announcements: Announcement[]) {
    const listed = new Set(announcements.map(({ id }) => id))
    const deleted = open
      .map(({ announcement }) => announcement)
      .filter(({ id }) => !listed.has(id))
    return [...announcements, ...deleted]
      .sort((a, b) => b.published_at.localeCompare(a.published_at))
      .map((announcement) => ({
        announcement,
        isEditing: isOpen(announcement.id),
        isDeleted: !listed.has(announcement.id),
      }))
  }

  const startEdit = (announcement: Announcement) =>
    setEdited((all) => [...all, { competitionId, announcement }])

  const endEdit = (id: string) =>
    setEdited((all) => all.filter((each) => each.announcement.id !== id))

  return { withEdited, startEdit, endEdit }
}
