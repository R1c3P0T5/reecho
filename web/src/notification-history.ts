import type {
  NotificationFilter,
  NotificationPage,
  UserNotification,
} from "@/api"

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
  isRead: (notification: UserNotification) => boolean,
  filter?: NotificationFilter
): NotificationHistory {
  const last = newest.notifications.at(-1)
  const [latest] = known.notifications
  // Without what lies in between, the older ones start over.
  const reaches =
    last && latest && newest.more && last.number <= latest.number
      ? last.number
      : undefined
  const listed = new Set(newest.notifications.map(({ number }) => number))
  const replaced = new Set(newest.notifications.map(replaceableSubject))
  const kept = known.notifications.filter((notification) => {
    if (listed.has(notification.number)) return false
    // The server no longer lists what was read just now, which keeps its place.
    if (filter === "unread" && isRead(notification)) return true
    if (reaches === undefined || notification.number >= reaches) return false
    const subject = replaceableSubject(notification)
    return isRead(notification) || !subject || !replaced.has(subject)
  })
  if (kept.length === 0) return newest
  const hasOlder = kept.some(({ number }) => number < (reaches ?? 0))
  return {
    notifications: [...newest.notifications, ...kept].sort(
      (a, b) => b.number - a.number
    ),
    more: hasOlder ? known.more : newest.more,
  }
}
