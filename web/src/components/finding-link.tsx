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
      className="relative rounded-sm tabular-nums underline decoration-muted-foreground underline-offset-3 outline-none hover:decoration-current focus-visible:ring-2 focus-visible:ring-ring after:absolute after:-inset-[3px]"
    >
      #{number}
    </Link>
  )
}
