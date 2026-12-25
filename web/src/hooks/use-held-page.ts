import { type PointerEvent, useState } from "react"

import type { NotificationPage } from "@/api"
import { useNotifications } from "@/hooks/use-notifications"

/** Holds the newest page while a mouse is over the list, so that a new row moves no other one from under it. */
export function useHeldPage() {
  const { loaded } = useNotifications()
  const [held, setHeld] = useState<NotificationPage>()
  return {
    /** Undefined while nothing is held. */
    held,
    holdProps: {
      // Not on entering: a list that opens under a resting pointer must still take its first answer.
      onPointerMove: ({ pointerType }: PointerEvent) => {
        if (pointerType !== "mouse" || loaded.state !== "loaded") return
        setHeld((current) => current ?? loaded.value)
      },
      onPointerLeave: () => setHeld(undefined),
    },
  }
}
