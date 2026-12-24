import { createContext, type RefObject, useContext, useEffect } from "react"

import { DialogLock } from "@/hooks/use-dialog-lock"
import { useStableCallback } from "@/hooks/use-stable-callback"

/** Holds what tells a dialog whether its form has unsaved input. */
export const UnsavedInputContext = createContext<RefObject<
  () => boolean
> | null>(null)

export const nothingUnsaved = () => false

/** Lets the dialog around a form ask before it closes, unless the input is on its way to the server. */
export function useUnsavedInput(hasUnsavedInput: () => boolean) {
  const holder = useContext(UnsavedInputContext)
  const lock = useContext(DialogLock)
  const check = useStableCallback(() => !lock?.current && hasUnsavedInput())
  useEffect(() => {
    if (!holder) return
    holder.current = check
    return () => {
      holder.current = nothingUnsaved
    }
  }, [holder, check])
}
