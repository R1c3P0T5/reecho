import { useEffect, useState } from "react"
import { matchPath, useLocation } from "react-router"

import { getNotifications } from "@/api"
import { useStableCallback } from "@/hooks/use-stable-callback"
import { onAnyTeamEvent } from "@/team-events"
import type { TeamEvent } from "@/team-streams"

/** A notification of these is a mention of the user or a verdict on a finding of theirs. */
const announced: readonly TeamEvent["type"][] = ["commented", "finding_judged"]

const none: ReadonlySet<number> = new Set()

/**
 * The numbers of the notifications to announce, which came in while the tab was visible.
 * Leaves out those that the page shows: of its challenge, and all on the notifications page.
 * Opening that page drops the ones announced before.
 */
export function useArrivedNotifications() {
  const [numbers, setNumbers] = useState(none)
  const { pathname } = useLocation()
  if (pathname === "/notifications" && numbers.size > 0) setNumbers(none)
  const isOnPage = useStableCallback(
    (challenge: TeamEvent["challenge"]) =>
      pathname === "/notifications" ||
      matchPath("/challenges/:challenge", pathname)?.params.challenge ===
        challenge
  )

  useEffect(() => {
    // On return, the stream replays what came while the tab was hidden.
    let skippedUpTo = Promise.resolve(0)
    function skipUpToNewest() {
      if (document.visibilityState !== "visible") return
      skippedUpTo = getNotifications({ limit: 1 }).then(
        ({ notifications }) => notifications[0]?.number ?? 0,
        () => 0
      )
    }
    document.addEventListener("visibilitychange", skipUpToNewest)
    const unsubscribe = onAnyTeamEvent(
      async ({ type, challenge, notification }) => {
        if (!notification || !announced.includes(type)) return
        if (document.visibilityState !== "visible" || isOnPage(challenge))
          return
        if (notification <= (await skippedUpTo)) return
        setNumbers((current) => new Set(current).add(notification))
      }
    )
    return () => {
      document.removeEventListener("visibilitychange", skipUpToNewest)
      unsubscribe()
    }
  }, [isOnPage])

  return { numbers, clear: () => setNumbers(none) }
}
