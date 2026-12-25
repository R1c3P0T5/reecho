import type { NotificationPage, UserNotification } from "@/api"

/** What the server keeps only the newest unread notification of. Undefined for the other kinds. */
function replaceableSubject({ challenge, event }: UserNotification) {
  const isReplaceable =
    event.type === "challenge_moved" || event.type === "challenge_updated"
  return challenge && isReplaceable
    ? `${challenge.id} ${event.type}`
    : undefined
}

/** The notifications that a list shows: the newest page, and the older ones that it has loaded. */
export type NotificationHistory = {
  notifications: UserNotification[]
  more: boolean
}

/** Puts the newest page before the known older ones, which it no longer reaches. */
export function withNewestPage(
  known: NotificationHistory,
  newest: NotificationPage,
  isRead: (notification: UserNotification) => boolean
): NotificationHistory {
  const last = newest.notifications.at(-1)
  const [latest] = known.notifications
  if (!last || !newest.more || !latest) return newest
  // Without what lies in between, the list starts over.
  if (last.number > latest.number) return newest
  const replaced = new Set(newest.notifications.map(replaceableSubject))
  const older = known.notifications.filter((notification) => {
    if (notification.number >= last.number) return false
    const subject = replaceableSubject(notification)
    return isRead(notification) || !subject || !replaced.has(subject)
  })
  if (older.length === 0) return newest
  return {
    notifications: [...newest.notifications, ...older],
    more: known.more,
  }
}
