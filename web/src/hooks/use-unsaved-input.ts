import { createContext, type RefObject, useContext, useEffect } from "react"

import { DialogLock } from "@/hooks/use-dialog-lock"
import { useStableCallback } from "@/hooks/use-stable-callback"

/** `discard` forgets what outlives the form, such as a draft. */
export type UnsavedCheck = (() => boolean) & { discard?: () => void }

/** Holds what tells a dialog or block whether its form has unsaved input. */
export const UnsavedInputContext =
  createContext<RefObject<UnsavedCheck> | null>(null)

export const nothingUnsaved: UnsavedCheck = () => false

/** Lets the frame around a form ask before it closes, unless the input is on its way to the server. */
export function useUnsavedInput(
  hasUnsavedInput: () => boolean,
  onDiscard?: () => void
) {
  const holder = useContext(UnsavedInputContext)
  const lock = useContext(DialogLock)
  const check = useStableCallback(() => !lock?.current && hasUnsavedInput())
  const discard = useStableCallback(() => onDiscard?.())
  useEffect(() => {
    if (!holder) return
    holder.current = Object.assign(check, { discard })
    return () => {
      holder.current = nothingUnsaved
    }
  }, [holder, check, discard])
}
