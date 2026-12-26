import type { UserNotification } from "@/api"
import { EventSummary } from "@/components/event-summary"
import { useText } from "@/i18n/language"

/** Tells what the actor did. Stands after the name of the actor. */
export function NotificationSummary({
  notification: { event, excerpt },
}: {
  notification: UserNotification
}) {
  const text = useText().notifications
  switch (event.type) {
    // Addressed to the reader, which the sentences of a challenge page are not.
    case "commented": {
      const { finding } = event.data
      return finding ? text.mentionedYouOn(`#${finding}`) : text.mentionedYou
    }
    case "challenge_moved":
      // Only a mention has an excerpt.
      return excerpt === null ? (
        <EventSummary event={event} />
      ) : (
        text.mentionedYou
      )
    case "writeup_author_changed":
      return text.namedYouWriteupAuthor
    case "assigned":
      return text.assignedYou
    case "challenges_imported":
      return text.imported(event.data.count)
    case "announcements_imported":
      return text.announcementsImported(event.data.count)
    default:
      return <EventSummary event={event} />
  }
}
