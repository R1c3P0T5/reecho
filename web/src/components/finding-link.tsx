import { useContext } from "react"
import { Link, useLocation } from "react-router"

import { FindingsPath } from "@/hooks/use-finding-numbers"

/** Leads to a finding on the page that holds them. */
export function FindingLink({ number }: { number: number }) {
  const { search, state } = useLocation()
  const pathname = useContext(FindingsPath)
  return (
    <Link
      // The search and state of another page mean nothing there.
      to={
        pathname
          ? { pathname, hash: `#${number}` }
          : { search, hash: `#${number}` }
      }
      state={pathname ? undefined : state}
      className="standalone-link relative font-medium text-foreground tabular-nums after:absolute after:-inset-[3px]"
    >
      #{number}
    </Link>
  )
}
