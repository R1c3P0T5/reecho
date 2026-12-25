import { useLocation, useNavigate } from "react-router"

const name = "map-closed"

/** Keeps in the URL whether the map shows what was closed. */
export function useClosedOnMap() {
  const { search, hash, state } = useLocation()
  const navigate = useNavigate()
  const showsClosed = new URLSearchParams(search).has(name)

  function showClosed(shows: boolean) {
    const next = new URLSearchParams(search)
    if (shows) next.set(name, "")
    else next.delete(name)
    navigate({ search: next.toString(), hash }, { replace: true, state })
  }

  return [showsClosed, showClosed] as const
}
