import type { UserNotification } from "@/api"
import { commentElementId } from "@/findings"
import { flagElementId } from "@/flags"
import { itemId } from "@/hooks/use-item-to-focus"
import { writeupPath } from "@/writeup-path"

/** Where the thing is that it tells about. Undefined when no page is left to open. */
export function notificationPath({
  event,
  challenge,
  competition,
}: UserNotification) {
  if (event.type === "announcement_added" && competition) {
    const hash = itemId("announcement", event.data.announcement)
    return `/competitions/${competition.id}/announcements#${hash}`
  }
  if (event.type === "announcements_imported" && competition) {
    return `/competitions/${competition.id}/announcements`
  }
  if (!challenge) {
    return competition ? `/competitions/${competition.id}` : undefined
  }
  if (challenge.deleted) return undefined
  if (event.type === "writeup_author_changed") return writeupPath(challenge.id)
  const page = `/challenges/${challenge.id}`
  if (event.type === "commented") {
    return `${page}#${commentElementId(event.data.comment)}`
  }
  if (event.type === "flag_judged") {
    return `${page}#${flagElementId(event.data.flag)}`
  }
  // The hash that selects a finding on the challenge page.
  if (event.type === "finding_judged") return `${page}#${event.data.finding}`
  return page
}
