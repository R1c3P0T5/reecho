import { Link, useLocation } from "react-router"

/** Leads to a finding on the same page. */
export function FindingLink({ number }: { number: number }) {
  const { search, state } = useLocation()
  return (
    <Link
      to={{ search, hash: `#${number}` }}
      state={state}
      className="rounded-sm tabular-nums underline decoration-muted-foreground underline-offset-3 outline-none hover:decoration-current focus-visible:ring-2 focus-visible:ring-ring"
    >
      #{number}
    </Link>
  )
}
