import { useMemo } from "react"
import { useSearchParams } from "react-router"

import { type BoardFilter, noFilter } from "@/board-filter"

const filterNames = Object.keys(noFilter) as (keyof BoardFilter)[]

/** Keeps the filter in the URL, so that a reload and a shared link show the same cards. */
export function useBoardFilter() {
  const [params, setParams] = useSearchParams()

  const filter = useMemo(() => {
    const read = { ...noFilter }
    for (const name of filterNames) read[name] = params.get(name) ?? ""
    // Saved links name the member filter `assignee`.
    read.member ||= params.get("assignee") ?? ""
    return read
  }, [params])

  function changeFilter(change: Partial<BoardFilter>) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if ("member" in change) next.delete("assignee")
        for (const [name, value] of Object.entries(change)) {
          if (value) next.set(name, value)
          else next.delete(name)
        }
        return next
      },
      { replace: true }
    )
  }

  return { filter, changeFilter }
}
