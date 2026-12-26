import { type PointerEvent, useState } from "react"

import type { NotificationPage } from "@/api"
import type { Loaded } from "@/loaded"

/** Holds the newest page while a mouse is over the list, so that a new row moves no other one from under it. */
export function useHeldPage(
  loaded: Loaded<NotificationPage>,
  /** Which list it is, so that the page of another one is never shown. */
  list = "all"
) {
  const [held, setHeld] = useState<{ list: string; page: NotificationPage }>()
  return {
    /** Undefined while nothing is held. */
    held: held?.list === list ? held.page : undefined,
    holdProps: {
      // Not on entering: a list that opens under a resting pointer must still take its first answer.
      onPointerMove: ({ pointerType }: PointerEvent) => {
        if (pointerType !== "mouse" || loaded.state !== "loaded") return
        setHeld((current) =>
          current?.list === list ? current : { list, page: loaded.value }
        )
      },
      onPointerLeave: () => setHeld(undefined),
    },
  }
}
