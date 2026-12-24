import { useLocation } from "react-router"

import { type FindingStatus, findingStatuses } from "@/api"

const name = "findings"

/** Keeps the status of the shown findings in the URL. */
export function useFindingFilter() {
  const { search } = useLocation()
  const params = new URLSearchParams(search)
  const status = findingStatuses.find((each) => each === params.get(name))

  function searchFor(status?: FindingStatus) {
    const next = new URLSearchParams(search)
    next.delete(name)
    if (status) next.set(name, status)
    return next.toString()
  }

  return { status, searchFor }
}
