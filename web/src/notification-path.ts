import type { UserNotification } from "@/api"
import { commentElementId } from "@/findings"
import { flagElementId } from "@/flags"
import { writeupPath } from "@/writeup-path"

/** Where the thing is that it tells about. Undefined when no page is left to open. */
export function notificationPath({
  event,
  challenge,
  competition,
}: UserNotification) {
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
  return page
}
