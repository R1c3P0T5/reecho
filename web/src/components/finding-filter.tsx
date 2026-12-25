import { Link, useLocation } from "react-router"

import { type Finding, findingStatuses } from "@/api"
import { notClosed, withStatus } from "@/findings"
import { useFindingFilter } from "@/hooks/use-finding-filter"
import { useText } from "@/i18n/language"

export function FindingFilter({ findings }: { findings: Finding[] }) {
  const text = useText()
  const { state } = useLocation()
  const { status: shown, searchFor } = useFindingFilter()
  return (
    <ul className="flex flex-wrap gap-1">
      {[undefined, ...findingStatuses].map((status) => (
        <li key={status ?? "not-closed"}>
          <Link
            to={{ search: searchFor(status) }}
            state={state}
            replace
            aria-current={shown === status}
            className="flex h-7 items-center gap-1.5 rounded-md px-2 supporting-text text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current=true]:bg-secondary aria-[current=true]:text-foreground max-md:h-10"
          >
            {status ? text.findingStatuses[status] : text.notClosed}
            <span className="tabular-nums">
              {
                (status ? withStatus(findings, status) : notClosed(findings))
                  .length
              }
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
