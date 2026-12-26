import { useSearchParams } from "react-router"

import { type WriteupFilter, writeupFilters } from "@/writeup-status"

/** Keeps the filter in the URL, so that Back from a writeup shows the same list. */
export function useWriteupFilter() {
  const [params, setParams] = useSearchParams()
  const filter =
    writeupFilters.find((known) => known === params.get("show")) ?? "solved"
  const changeFilter = (show: WriteupFilter) =>
    setParams(show === "solved" ? {} : { show }, { replace: true })
  return [filter, changeFilter] as const
}
