import { cn } from "cn"
import { useContext } from "react"
import { Link, useLocation } from "react-router"

import { FindingsPath } from "@/hooks/use-finding-numbers"

type Props = { number: number }

/** A finding number that stands alone, such as in the facts of a finding. */
export function FindingLink({ number }: Props) {
  return (
    <NumberLink
      number={number}
      className="standalone-link font-medium text-foreground"
    />
  )
}

/** A finding number in a sentence or running text. */
export function FindingReference({ number }: Props) {
  return <NumberLink number={number} className="inline-link" />
}

/** Leads to a finding on the page that holds them. */
function NumberLink({ number, className }: Props & { className: string }) {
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
      className={cn(
        "relative tabular-nums after:absolute after:-inset-[3px]",
        className
      )}
    >
      #{number}
    </Link>
  )
}
