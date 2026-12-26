import { useEffect, useState } from "react"

import {
  getNotifications,
  type NotificationFilter,
  type NotificationPage,
} from "@/api"
import { useNotifications } from "@/hooks/use-notifications"
import { useSubmit } from "@/hooks/use-submit"
import {
  type NotificationHistory,
  withNewestPage,
} from "@/notification-history"

/** What one list has loaded, and of which filter. */
export type NotificationStore = {
  filter?: NotificationFilter
  history?: NotificationHistory
  keepHistory: (
    change: (known?: NotificationHistory) => NotificationHistory
  ) => void
}

export function useNotificationHistory(
  newest: NotificationPage,
  { filter, history: known, keepHistory }: NotificationStore
) {
  const { isRead, teamList } = useNotifications()
  const merge = (older?: NotificationHistory) =>
    older ? withNewestPage(older, newest, isRead, filter) : newest
  const history = merge(known)
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a new page or a reset changes what is kept
  useEffect(() => keepHistory(merge), [newest, keepHistory])
  const teamIds = new Set(teamList.split(","))
  /** The number of the first one that the last request added. */
  const [firstOlder, setFirstOlder] = useState<number>()

  const {
    submit: loadOlder,
    failure,
    pending,
  } = useSubmit<number>(async (before) => {
    const older = await getNotifications({ filter, before })
    setFirstOlder(older.notifications[0]?.number)
    keepHistory((known = newest) =>
      // The list can have started over or grown meanwhile.
      known.notifications.at(-1)?.number === before
        ? {
            notifications: [...known.notifications, ...older.notifications],
            more: older.more,
          }
        : known
    )
  })

  return {
    // The newest page can be from before the user left a team.
    notifications: history.notifications.filter(({ team }) =>
      teamIds.has(team.id)
    ),
    more: history.more,
    loadOlder,
    firstOlder,
    failure,
    pending,
  }
}
