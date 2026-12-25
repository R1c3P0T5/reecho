import { useEffect, useRef, useState } from "react"

import { isUser } from "@/actors"
import type { Comment } from "@/api"
import { useViewer } from "@/hooks/use-viewer"
import { storeChoice } from "@/stored-choice"

function storedTime(key: string) {
  try {
    return Number(localStorage.getItem(key)) || 0
  } catch {
    // The browser blocks storage.
    return 0
  }
}

/**
 * How many comments others wrote since the user last had them in view in this browser.
 * The count stays while they are in view. The first visit has seen them all.
 */
export function useNewComments(
  challengeId: string,
  comments: Comment[],
  isShown: boolean
) {
  const viewer = useViewer()
  const key = `seen-comments:${viewer.id}:${challengeId}`
  // A time before every comment, and not 0, which would read as never visited.
  const newest = Math.max(1, ...comments.map(({ at }) => Date.parse(at)))
  const [seen, setSeen] = useState(() => storedTime(key) || newest)
  const latest = useRef(newest)
  latest.current = newest

  useEffect(() => {
    if (isShown || !storedTime(key)) storeChoice(key, String(newest))
  }, [key, isShown, newest])
  useEffect(() => {
    if (isShown) return () => setSeen(latest.current)
  }, [isShown])

  return comments.filter(
    ({ actor, at }) => Date.parse(at) > seen && !isUser(actor, viewer.id)
  ).length
}
