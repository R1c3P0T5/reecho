import { useId } from "react"
import { Link } from "react-router"

import type { BoardChallenge } from "@/api"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"
import { writeupPath } from "@/writeup-path"
import { matchesWriteupFilter } from "@/writeup-status"

type Props = { challenges: BoardChallenge[]; viewerId: string }

/** The solved challenges that the collected writeups lack, each with a way to write it. */
export function UnwrittenSolves({ challenges, viewerId }: Props) {
  const text = useText().writeup
  const headingId = useId()
  const unwritten = challenges.filter((challenge) =>
    matchesWriteupFilter(challenge, "solved_missing", viewerId)
  )
  if (unwritten.length === 0) return null
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 id={headingId} className="font-medium">
        {text.list.filters.solved_missing}{" "}
        <span className="text-muted-foreground tabular-nums">
          {unwritten.length}
        </span>
      </h2>
      <ul className="divide-y border-y">
        {unwritten.map((challenge) => (
          <li
            key={challenge.id}
            className="flex items-center justify-between gap-4"
          >
            <span className="wrap-anywhere min-w-0 py-2">
              <UntrustedText>{challenge.name}</UntrustedText>
              {challenge.category && (
                <span className="supporting-text ml-2 text-muted-foreground">
                  <UntrustedText>{challenge.category}</UntrustedText>
                </span>
              )}
            </span>
            <Link
              to={writeupPath(challenge.id)}
              state={{ isWriting: true }}
              aria-label={text.writeChallenge(challenge.name)}
              className="flex min-h-10 shrink-0 items-center rounded-sm underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-8"
            >
              {text.write}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
