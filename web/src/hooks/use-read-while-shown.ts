import { useEffect } from "react"

import { getNotifications } from "@/api"
import { holdLockWhile, shownChallengeLock } from "@/desktop-notifications"
import { useNotifications } from "@/hooks/use-notifications"
import { onTeamEvent } from "@/team-events"

const isShown = () => document.visibilityState === "visible"

/**
 * Marks the notifications of the challenge as read while its page is visible.
 * A failure leaves them unread, which the list shows.
 */
export function useReadWhileShown(teamId: string, challengeId: string) {
  const { markChallengeRead } = useNotifications()

  // No tab shows a desktop notification of what this one shows.
  useEffect(
    () => holdLockWhile(shownChallengeLock(challengeId), isShown),
    [challengeId]
  )

  useEffect(() => {
    let hasLeft = false
    const markUpTo = (number: number) =>
      markChallengeRead(challengeId, number).catch(() => {})

    // Up to the newest one of any challenge, of which the server takes those of this one.
    async function markAll() {
      if (!isShown()) return
      const page = await getNotifications({ limit: 1 }).catch(() => undefined)
      const newest = page?.notifications[0]
      // The tab can be hidden by now, or the page left.
      if (hasLeft || !isShown()) return
      if (newest && page.unread > 0) markUpTo(newest.number)
    }

    markAll()
    document.addEventListener("visibilitychange", markAll)
    addEventListener("online", markAll)
    const unsubscribe = onTeamEvent(teamId, (event) => {
      // The stream has skipped events, which may have brought notifications.
      if (event.type === "reset" || event.type === "opened") markAll()
      else if (event.challenge === challengeId && event.notification) {
        if (isShown()) markUpTo(event.notification)
      }
    })
    return () => {
      hasLeft = true
      document.removeEventListener("visibilitychange", markAll)
      removeEventListener("online", markAll)
      unsubscribe()
    }
  }, [teamId, challengeId, markChallengeRead])
}
