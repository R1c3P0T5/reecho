import { useState } from "react"
import { useLocation, useNavigation } from "react-router"

/** Whether a layer over the page is open. Every navigation closes it, so that Back does not open it again. */
export function useOpenUntilNavigation(isHeldClosed: boolean) {
  const { key } = useLocation()
  const isNavigating = useNavigation().state !== "idle"
  const [openAt, setOpenAt] = useState<string>()
  if (
    openAt !== undefined &&
    (openAt !== key || isNavigating || isHeldClosed)
  ) {
    setOpenAt(undefined)
  }
  const setOpen = (open: boolean) => setOpenAt(open ? key : undefined)
  return [openAt !== undefined, setOpen] as const
}
