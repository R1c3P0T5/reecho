import { Link } from "react-router"

import type { BoardChallenge } from "@/api"
import { useText } from "@/i18n/language"
import type { WriteupFilter } from "@/writeup-status"
import { matchesWriteupFilter } from "@/writeup-status"

type Props = { challenges: BoardChallenge[]; viewerId: string }

const filter: WriteupFilter = "solved_missing"

/** Leads to the solved challenges that the collected writeups lack. */
export function UnwrittenSolvesLink({ challenges, viewerId }: Props) {
  const text = useText().writeup
  const { length: count } = challenges.filter((challenge) =>
    matchesWriteupFilter(challenge, filter, viewerId)
  )
  if (count === 0) return null
  return (
    <Link
      to={{ search: `show=${filter}` }}
      className="supporting-text flex min-h-10 items-center self-start rounded-sm text-muted-foreground tabular-nums underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:min-h-8"
    >
      {text.solvesWithoutWriteup(count)}
    </Link>
  )
}
