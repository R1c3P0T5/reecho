import { useCallback, useEffect, useMemo, useState } from "react"

import {
  getNotifications,
  type NotificationFilter,
  type NotificationPage,
} from "@/api"
import { useLoaded } from "@/hooks/use-loaded"
import {
  changesNotifications,
  useNotifications,
} from "@/hooks/use-notifications"
import { useAnyMatchingTeamEvents } from "@/hooks/use-team-events"
import type { NotificationHistory } from "@/notification-history"

const nothing: NotificationPage = { unread: 0, notifications: [], more: false }

// Without a filter, the list is the one that the whole app keeps.
const loadFiltered = async (filter: NotificationFilter | undefined) =>
  filter ? getNotifications({ filter }) : nothing

/** The notifications that the filter lets through, asked for anew with each page that shows them. */
export function useFilteredNotifications(filter?: NotificationFilter) {
  const { loaded, refreshFailure, refresh, retry } = useLoaded(
    loadFiltered,
    filter
  )
  const { historyOf, keepHistory: keep } = useNotifications()
  const history = filter && historyOf(filter)
  const keepHistory = useCallback(
    (change: (known?: NotificationHistory) => NotificationHistory) =>
      keep(change, filter),
    [keep, filter]
  )
  // Back must find the rows at once, or the page is too short for its scroll position.
  const [opened, setOpened] = useState({ filter, history })
  if (opened.filter !== filter) setOpened({ filter, history })
  const before = useMemo(
    () =>
      opened.history && {
        state: "loaded" as const,
        value: { unread: 0, ...opened.history },
      },
    [opened]
  )

  useAnyMatchingTeamEvents(changesNotifications, refresh)
  useEffect(() => {
    addEventListener("online", refresh)
    return () => removeEventListener("online", refresh)
  }, [refresh])

  return {
    filter,
    loaded: loaded.state === "loading" && before ? before : loaded,
    refreshFailure,
    refresh,
    retry,
    history,
    keepHistory,
  }
}
