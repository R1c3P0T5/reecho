import { useEffect } from "react"
import { useLocation, useNavigate } from "react-router"

/** The group of writeups that a link has led to, for one arrival. */
export function useAskedGroup(): string | undefined {
  const { search, state } = useLocation()
  const navigate = useNavigate()
  // Else a tab, a reload and Back would ask for the group again.
  useEffect(() => {
    if (!state?.group) return
    navigate(
      { search },
      { replace: true, state: { ...state, group: undefined } }
    )
  }, [search, state, navigate])
  return state?.group
}
