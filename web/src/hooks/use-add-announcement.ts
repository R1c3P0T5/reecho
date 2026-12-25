import type { AnnouncementDetails, BoardCompetition } from "@/api"
import { enteredFields, useLateFailure } from "@/hooks/use-late-failure"

/** Adds an announcement, and reports a failure also once the form is gone. */
export function useAddAnnouncement(
  competition: BoardCompetition,
  onAdd: (details: AnnouncementDetails) => Promise<void>
) {
  const takeOverLate = useLateFailure()
  return async (details: AnnouncementDetails) => {
    try {
      await onAdd(details)
    } catch (error) {
      takeOverLate(
        competition,
        error,
        (text) => text.inputKept(text.quoted(text.announcements.add)),
        (text) =>
          enteredFields([
            [text.announcements.titleField, details.title],
            [text.announcements.text, details.text],
          ])
      )
      throw error
    }
  }
}
