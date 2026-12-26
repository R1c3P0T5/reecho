import { useSyncExternalStore } from "react"

/** The widths below `md`, which have the top bar instead of the sidebar. */
const phone = matchMedia("(width < 48rem)")

function subscribe(listener: () => void) {
  phone.addEventListener("change", listener)
  return () => phone.removeEventListener("change", listener)
}

export const useIsPhone = () =>
  useSyncExternalStore(subscribe, () => phone.matches)
