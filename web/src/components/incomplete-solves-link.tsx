import { Link } from "react-router"

import type { BoardChallenge } from "@/api"
import { useText } from "@/i18n/language"
import { incompleteSolves, writeupGroupOf } from "@/writeup-status"

/** Leads to the solved challenges whose writeup is not complete. */
export function IncompleteSolvesLink({
  challenges,
}: {
  challenges: BoardChallenge[]
}) {
  const text = useText().writeup
  const incomplete = incompleteSolves(challenges)
  const [first] = incomplete
  if (!first) return null
  return (
    <Link
      to={{ search: "" }}
      state={{ group: writeupGroupOf(first) }}
      className="supporting-text flex min-h-10 items-center self-start standalone-link font-medium tabular-nums md:min-h-8"
    >
      {text.incompleteSolves(incomplete.length)}
    </Link>
  )
}
