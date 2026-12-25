import { useEffect } from "react"
import { useLocation, useNavigate, useNavigation } from "react-router"

import { pageKeyOf } from "@/page-key"

/** Replaces the address of the page with the one it has, and keeps the page. */
export function useCorrectAddress(path: string) {
  const location = useLocation()
  const navigate = useNavigate()
  // A navigation under way must not be cancelled.
  const isIdle = useNavigation().state === "idle"

  useEffect(() => {
    if (!isIdle || path === location.pathname) return
    const { search, hash, state } = location
    navigate(
      { pathname: path, search, hash },
      { replace: true, state: { ...state, pageKey: pageKeyOf(location) } }
    )
  }, [isIdle, path, location, navigate])
}
