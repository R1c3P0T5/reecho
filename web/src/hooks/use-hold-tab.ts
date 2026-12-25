import { useEffect } from "react"

import { useStableCallback } from "@/hooks/use-stable-callback"

/** Makes the browser ask before the tab closes on unsaved input. */
export function useHoldTab(hasUnsavedInput: () => boolean) {
  const check = useStableCallback(hasUnsavedInput)
  useEffect(() => {
    const hold = (event: BeforeUnloadEvent) => {
      if (check()) event.preventDefault()
    }
    addEventListener("beforeunload", hold)
    return () => removeEventListener("beforeunload", hold)
  }, [check])
}
