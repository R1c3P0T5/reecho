import { cn } from "cn"
import type { ReactNode } from "react"
import { Link, useLocation } from "react-router"

import type { BoardChallenge } from "@/api"
import { EventActorLabel } from "@/components/event-actor-label"
import { TimeSince } from "@/components/time-since"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"
import { writeupColumns } from "@/writeup-grid"
import { writeupPath } from "@/writeup-path"
import { writeupGroupOf } from "@/writeup-status"

type Props = {
  challenge: BoardChallenge
  /** Stands in the column of the writer. */
  children: ReactNode
}

/** A challenge and its writeup. The whole row leads to the writeup, apart from its own controls. */
export function WriteupRow({ challenge, children }: Props) {
  const text = useText()
  const { search } = useLocation()
  const { writeup, points, category } = challenge
  const action = writeup ? text.writeup.read : text.writeup.write
  const notes = [
    writeupGroupOf(challenge) === "writing" &&
      !writeup?.edited_by_member &&
      text.writeup.list.byClientsOnly,
    challenge.locked && text.ctfd.origin.locked,
    challenge.missing_on_platform_since && text.ctfd.origin.missing,
  ].filter((note) => typeof note === "string")

  return (
    <li
      data-row={challenge.id}
      className={cn(
        "relative grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-2 py-1.5 hover:bg-muted",
        writeupColumns
      )}
    >
      <div className="flex min-w-0 flex-col @4xl:col-start-2 @4xl:row-start-1">
        <span className="wrap-anywhere font-medium">
          <UntrustedText>{challenge.name}</UntrustedText>
        </span>
        {notes.length > 0 && (
          <span className="supporting-text text-muted-foreground">
            {notes.join(" · ")}
          </span>
        )}
      </div>
      <div className="col-span-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 @4xl:contents">
        <span className="wrap-anywhere supporting-text min-w-0 text-muted-foreground empty:hidden @4xl:col-start-1 @4xl:row-start-1">
          <UntrustedText>{category}</UntrustedText>
        </span>
        {points !== null && (
          <span className="supporting-text text-muted-foreground tabular-nums @4xl:col-start-3 @4xl:row-start-1 @4xl:text-right">
            <span className="@4xl:hidden">{text.pointCount(points)}</span>
            <span className="hidden @4xl:inline">{points}</span>
          </span>
        )}
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 @4xl:col-start-4 @4xl:row-start-1">
          {children}
        </div>
        {writeup && (
          <div className="supporting-text flex min-w-0 flex-wrap items-center gap-x-2 text-muted-foreground @4xl:col-start-5 @4xl:row-start-1 @4xl:flex-col @4xl:items-start">
            <span className="@4xl:sr-only">
              {text.writeup.list.columns.lastEdit}
            </span>
            <span className="wrap-anywhere min-w-0">
              <EventActorLabel actor={writeup.actor} />
            </span>
            <TimeSince time={writeup.at} phrase={text.ago} />
          </div>
        )}
      </div>
      {/* The link covers the row. Last in the order of the keys, as on screen. */}
      <Link
        to={writeupPath(challenge.id)}
        state={{ isWriting: !writeup, list: { search } }}
        data-control="action"
        aria-label={text.writeup.list.actionOf(action, challenge.name)}
        className="col-start-2 row-start-1 -my-2.5 flex min-h-10 min-w-12 items-center justify-end font-medium md:my-0 outline-none after:absolute after:inset-0 underline-offset-3 hover:underline focus-visible:underline focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset md:min-h-8 @4xl:col-start-6"
      >
        {action}
      </Link>
    </li>
  )
}
