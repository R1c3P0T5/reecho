import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react"

import {
  getNewestNotifications,
  isGone,
  type NotificationFilter,
  type RequestError,
  readNotification,
  readNotificationsUpTo,
  type User,
  type UserNotification,
} from "@/api"
import { useLoaded } from "@/hooks/use-loaded"
import { useAnyMatchingTeamEvents } from "@/hooks/use-team-events"
import type { NotificationHistory } from "@/notification-history"
import type { TeamEvent } from "@/team-streams"

/** What this tab or another one marked as read, which pages loaded before do not tell. */
type ReadMarks = {
  upTo: number
  numbers: ReadonlySet<number>
  /** Up to which number the notifications of a challenge are read. */
  challenges: ReadonlyMap<string, number>
}

/** What each list has loaded. */
type Histories = Partial<
  Record<NotificationFilter | "all", NotificationHistory>
>

type Mark = { number: number } | { upTo: number; challenge?: string }

type Message = { userId: User["id"]; mark: Mark }

// Reading leaves no event, so the other tabs of the browser tell each other.
const otherTabs = new BroadcastChannel("reecho-notifications")

// A deletion or a restore of a competition takes away or brings back its notifications.
export const changesNotifications = ({ type, notification }: TeamEvent) =>
  notification !== undefined || type === "competition_changed"

function withMark(marks: ReadMarks, mark: Mark): ReadMarks {
  if (!("upTo" in mark)) {
    return { ...marks, numbers: new Set(marks.numbers).add(mark.number) }
  }
  const { upTo, challenge } = mark
  if (!challenge) return { ...marks, upTo: Math.max(marks.upTo, upTo) }
  const known = marks.challenges.get(challenge) ?? 0
  const challenges = new Map(marks.challenges)
  return {
    ...marks,
    challenges: challenges.set(challenge, Math.max(known, upTo)),
  }
}

const noMarks: ReadMarks = {
  upTo: 0,
  numbers: new Set(),
  challenges: new Map(),
}

function isMarked(
  { number, challenge, event }: UserNotification,
  { upTo, numbers, challenges }: ReadMarks
) {
  if (number <= upTo || numbers.has(number)) return true
  // An announcement can be about several challenges, and the server leaves it.
  if (!challenge || event.type === "announcement_added") return false
  return number <= (challenges.get(challenge.id) ?? 0)
}

/** The newest notifications of the user, kept up to date. */
export function useNotificationFeed({ id: userId, teams }: User) {
  const { loaded, refreshFailure, refresh, retry, change } = useLoaded(
    getNewestNotifications,
    undefined
  )
  const [marks, setMarks] = useState(noMarks)

  useAnyMatchingTeamEvents(changesNotifications, refresh)

  // Leaving a team deletes the notifications from it.
  const teamList = teams.map(({ id }) => id).join()

  // Kept here, so that the older rows are still there after Back.
  const owner = `${userId} ${teamList}`
  const [kept, setKept] = useState<{ owner: string; histories: Histories }>()
  const keepHistory = useCallback(
    (
      change: (known?: NotificationHistory) => NotificationHistory,
      filter: NotificationFilter | "all" = "all"
    ) =>
      setKept((current) => {
        const histories = current?.owner === owner ? current.histories : {}
        return {
          owner,
          histories: { ...histories, [filter]: change(histories[filter]) },
        }
      }),
    [owner]
  )
  const forgetHistory = useCallback(
    (filter: NotificationFilter) =>
      setKept(
        (current) =>
          current && {
            ...current,
            histories: { ...current.histories, [filter]: undefined },
          }
      ),
    []
  )
  const histories: Histories = kept?.owner === owner ? kept.histories : {}
  const [loadedTeamList, setLoadedTeamList] = useState(teamList)
  useEffect(() => {
    if (teamList === loadedTeamList) return
    setLoadedTeamList(teamList)
    refresh()
  }, [teamList, loadedTeamList, refresh])

  useEffect(() => {
    const follow = ({ data }: MessageEvent<Message>) => {
      if (data.userId !== userId) return
      setMarks((known) => withMark(known, data.mark))
      refresh()
    }
    otherTabs.addEventListener("message", follow)
    addEventListener("online", refresh)
    return () => {
      otherTabs.removeEventListener("message", follow)
      removeEventListener("online", refresh)
    }
  }, [userId, refresh])

  const read = useCallback(
    async (request: Promise<{ unread: number }>, mark: Mark) => {
      try {
        await change(request, (page, { unread }) => ({ ...page, unread }))
      } catch (error) {
        if (!isGone(error as RequestError)) throw error
        // A newer notification has replaced it.
        return refresh()
      }
      setMarks((known) => withMark(known, mark))
      otherTabs.postMessage({ userId, mark } satisfies Message)
    },
    [change, refresh, userId]
  )

  const markChallengeRead = useCallback(
    (challenge: string, upTo: number) =>
      read(readNotificationsUpTo(upTo, challenge), { upTo, challenge }),
    [read]
  )

  return {
    loaded,
    refreshFailure,
    refresh,
    /** The IDs of the teams of the user, in one string that changes only with them. */
    teamList,
    /** What the list of all has loaded. Undefined again once the user or the teams change. */
    history: histories.all,
    /** The same for a filtered list. */
    historyOf: (filter: NotificationFilter) => histories[filter],
    keepHistory,
    forgetHistory,
    retry,
    /** 0 as long as it is not known. */
    unread: loaded.state === "loaded" ? loaded.value.unread : 0,
    isRead: (notification: UserNotification) =>
      notification.read || isMarked(notification, marks),
    markRead: (number: number) => read(readNotification(number), { number }),
    markReadUpTo: (upTo: number) => read(readNotificationsUpTo(upTo), { upTo }),
    markChallengeRead,
  }
}

export type NotificationFeed = ReturnType<typeof useNotificationFeed>

export const NotificationsContext = createContext<NotificationFeed | null>(null)

export function useNotifications() {
  const feed = useContext(NotificationsContext)
  if (!feed) throw new Error("No NotificationsContext around the component")
  return feed
}
