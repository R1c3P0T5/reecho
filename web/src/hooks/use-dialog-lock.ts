import { createContext, type RefObject, useRef } from "react"

/** Set while a request from inside the dialog is pending. */
export const DialogLock = createContext<RefObject<boolean> | null>(null)

/** Keeps a dialog open until the pending request is answered. */
export function useDialogLock(onOpenChange: (open: boolean) => void) {
  const lock = useRef(false)
  return {
    lock,
    changeOpen: (open: boolean) => {
      if (!lock.current) onOpenChange(open)
    },
  }
}
