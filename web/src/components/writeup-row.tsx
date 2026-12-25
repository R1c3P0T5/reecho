import { cn } from "cn"
import { CircleDashedIcon, SquareTerminalIcon, UserPenIcon } from "lucide-react"
import { Link } from "react-router"

import type { BoardChallenge } from "@/api"
import { Byline } from "@/components/byline"
import { StateLabel } from "@/components/state-label"
import { UntrustedText } from "@/components/untrusted-text"
import { useMemberNames } from "@/hooks/use-member-names"
import { useText } from "@/i18n/language"
import { writeupPath } from "@/writeup-path"
import {
  isWriteupLeft,
  type WriteupStatus,
  writeupStatusOf,
} from "@/writeup-status"

const statusIcons: Record<WriteupStatus, typeof SquareTerminalIcon> = {
  missing: CircleDashedIcon,
  clients_only: SquareTerminalIcon,
  edited: UserPenIcon,
}

/** A challenge and the state of its writeup. The whole row leads to the writeup. */
export function WriteupRow({ challenge }: { challenge: BoardChallenge }) {
  const text = useText()
  const memberNames = useMemberNames()
  const { writeup, points, category } = challenge
  const status = writeupStatusOf(challenge)
  const Icon = statusIcons[status]
  const isLeft = isWriteupLeft(challenge)
  const assignees = challenge.assignees.flatMap(
    (id) => memberNames.get(id) ?? []
  )
  const notes = [
    challenge.locked && text.ctfd.origin.locked,
    challenge.missing_on_ctfd_since && text.ctfd.origin.missing,
  ].filter((note) => typeof note === "string")

  return (
    <li className="relative grid @3xl:grid-cols-[minmax(0,1fr)_6rem_5.5rem_13rem_minmax(0,14rem)] items-start gap-x-4 gap-y-1 px-2 py-2.5 hover:bg-muted/50">
      <div className="flex min-w-0 flex-col">
        <Link
          to={writeupPath(challenge.id)}
          state={writeup ? undefined : { isWriting: true }}
          className="wrap-anywhere font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
        >
          <UntrustedText>{challenge.name}</UntrustedText>
        </Link>
        {(category || notes.length > 0) && (
          <p className="wrap-anywhere supporting-text text-muted-foreground">
            {category && <UntrustedText>{category}</UntrustedText>}
            {notes.map((note) => (
              <span key={note} className="not-first:before:content-['_·_']">
                {note}
              </span>
            ))}
          </p>
        )}
        {assignees.length > 0 && (
          <p className="wrap-anywhere line-clamp-2 supporting-text text-muted-foreground">
            {text.assignedTo}
            <UntrustedText>{assignees.join(text.listSeparator)}</UntrustedText>
          </p>
        )}
      </div>
      <div className="@3xl:contents flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="flex h-5 items-center">
          <StateLabel state={challenge.state} />
        </span>
        <span className="@3xl:text-right supporting-text leading-5 text-muted-foreground tabular-nums">
          {points !== null && text.pointCount(points)}
        </span>
        <span
          className={cn(
            "inline-flex h-5 items-center gap-1.5",
            isLeft ? "font-medium" : "text-muted-foreground"
          )}
        >
          <Icon className="size-3.5 shrink-0" aria-hidden="true" />
          {text.writeup.list.statuses[status]}
        </span>
      </div>
      {writeup && (
        <Byline actor={writeup.actor} at={writeup.at}>
          <span>{text.writeup.version(writeup.version)}</span>
        </Byline>
      )}
    </li>
  )
}
