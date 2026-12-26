import { useEffect, useRef } from "react"
import { useNavigate } from "react-router"

import { actorName } from "@/actors"
import { announcedEvents } from "@/announced-events"
import type { User, UserNotification } from "@/api"
import {
  claimUnnoticed,
  holdLockWhile,
  lookingLock,
} from "@/desktop-notifications"
import { useDesktopNotificationState } from "@/hooks/use-desktop-notification-state"
import { useNotifications } from "@/hooks/use-notifications"
import { useStableCallback } from "@/hooks/use-stable-callback"
import type { Text } from "@/i18n/en"
import { useText } from "@/i18n/language"
import { judgementOf } from "@/judgements"
import { notificationPath } from "@/notification-path"
import { keepStreamsWhileHidden } from "@/team-events"
import { visibleText } from "@/visible-text"

/** A tab behind another window or on a second screen is visible to the browser, and not looked at. */
const isLookedAt = () =>
  document.visibilityState === "visible" && document.hasFocus()

/**
 * Shows the mentions and the verdicts that arrive while nobody looks at Reecho as
 * notifications of the operating system, and takes them back once they are read.
 */
export function useDesktopNotifications(userId: User["id"]) {
  const { loaded, isRead } = useNotifications()
  const isOn = useDesktopNotificationState(userId) === "on"
  const text = useText()
  const navigate = useNavigate()
  /** The newest notification that this tab has seen. */
  const seenUpTo = useRef<number>(undefined)
  const shown = useRef(new Map<Notification, UserNotification[]>())
  const canShow = useRef(false)

  useEffect(() => holdLockWhile(lookingLock, isLookedAt), [])

  useEffect(() => {
    if (!isOn) return
    canShow.current = true
    keepStreamsWhileHidden(true)
    const notifications = shown.current
    // A click has no effect once the tab is gone.
    const closeAll = () => {
      for (const notification of notifications.keys()) notification.close()
      notifications.clear()
    }
    addEventListener("pagehide", closeAll)
    return () => {
      canShow.current = false
      keepStreamsWhileHidden(false)
      removeEventListener("pagehide", closeAll)
      closeAll()
    }
  }, [isOn])

  const show = useStableCallback(async (fresh: UserNotification[]) => {
    const items = await claimUnnoticed(userId, fresh)
    if (items.length === 0 || !canShow.current) return
    const { title, body } = messageOf(text, items)
    let notification: Notification
    try {
      notification = new Notification(title, {
        body,
        tag: `reecho-${userId}-${items[0].number}`,
      })
    } catch {
      // A browser that only lets a service worker show notifications.
      return
    }
    shown.current.set(notification, items)
    notification.onclick = () => {
      window.focus()
      notification.close()
      shown.current.delete(notification)
      const path = items.length === 1 ? notificationPath(items[0]) : undefined
      navigate(path ?? "/notifications")
    }
  })
  const showNew = useStableCallback((notifications: UserNotification[]) => {
    const upTo = seenUpTo.current
    seenUpTo.current = Math.max(upTo ?? 0, notifications[0]?.number ?? 0)
    // What was there before the tab loaded is not news.
    if (upTo === undefined || !isOn) return
    const fresh = notifications.filter(
      (notification) =>
        notification.number > upTo &&
        !isRead(notification) &&
        announcedEvents.includes(notification.event.type)
    )
    // Together they make one notification, however many a replay brings.
    if (fresh.length > 0) show(fresh)
  })

  useEffect(() => {
    if (loaded.state === "loaded") showNew(loaded.value.notifications)
  }, [loaded, showNew])

  useEffect(() => {
    const listed =
      loaded.state === "loaded" ? loaded.value.notifications : undefined
    for (const [notification, items] of shown.current) {
      const areRead = items.every((item) =>
        isRead(listed?.find(({ number }) => number === item.number) ?? item)
      )
      if (!areRead) continue
      notification.close()
      shown.current.delete(notification)
    }
  })
}

/** Names the challenge, the actor and what they did. Never a comment or a note, which can hold a flag. */
function messageOf(text: Text, items: UserNotification[]) {
  const [{ challenge, event }] = items
  if (items.length > 1) {
    return {
      title: "Reecho",
      body: text.notifications.newCount(items.length),
    }
  }
  // The isolates keep the direction of a name from reordering the sentence.
  const actor = `\u2068${visibleText(actorName(event.actor))}\u2069`
  return {
    title: challenge ? visibleText(challenge.name) : "Reecho",
    body: `${actor} ${sentenceOf(text, event)}`,
  }
}

function sentenceOf(text: Text, event: UserNotification["event"]) {
  if (event.type === "finding_judged") {
    const judgement = judgementOf(event.data)
    return text.events.findingJudged[judgement](`#${event.data.finding}`)
  }
  const finding = event.type === "commented" && event.data.finding
  return finding
    ? text.notifications.mentionedYouOn(`#${finding}`)
    : text.notifications.mentionedYou
}
