import { ArrowLeftIcon } from "lucide-react"
import type { ReactNode } from "react"
import { Link, useLocation } from "react-router"

import type { Challenge, ChallengeState, FullChallenge } from "@/api"
import { boardAddress } from "@/board-address"
import { Assignees } from "@/components/assignees"
import { CTFdOrigin } from "@/components/ctfd-origin"
import { LinkedNote } from "@/components/linked-note"
import { PageHeading } from "@/components/page-heading"
import { StateMenu } from "@/components/state-menu"
import { TimeSince } from "@/components/time-since"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

type Props = {
  challenge: FullChallenge
  /** The menu beside the name. */
  actions: ReactNode
  /** Changes the name and the other details. */
  editButton: ReactNode
  onMove: (
    challenge: Challenge,
    to: ChallengeState,
    note?: string
  ) => Promise<void>
  onAssign: (userId: string) => Promise<void>
  onUnassign: (userId: string) => Promise<void>
}

export function ChallengeHeader({
  challenge,
  actions,
  editButton,
  onMove,
  onAssign,
  onUnassign,
}: Props) {
  const text = useText()
  const location = useLocation()
  const { name, category, points, state_since, state_note } = challenge
  return (
    <header className="flex min-w-0 flex-col gap-2">
      <Link
        to={boardAddress(challenge.competition, location)}
        className="-my-1 flex items-center gap-1.5 self-start rounded-sm py-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-10"
      >
        <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
        {text.board}
      </Link>
      <div className="flex items-start justify-between gap-4">
        <PageHeading>{name}</PageHeading>
        {actions}
      </div>
      <div className="wrap-anywhere flex min-h-8 flex-wrap items-center gap-x-4 gap-y-2 text-muted-foreground">
        <StateMenu challenge={challenge} onMove={onMove} />
        <TimeSince time={state_since} phrase={text.forAge} />
        {category && <UntrustedText>{category}</UntrustedText>}
        {points !== null && (
          <span className="tabular-nums">{text.pointCount(points)}</span>
        )}
        {challenge.managed_by === "ctfd" && (
          <CTFdOrigin challenge={challenge} />
        )}
        <Assignees
          assignees={challenge.assignees}
          onAssign={onAssign}
          onUnassign={onUnassign}
        />
        {editButton}
      </div>
      {state_note && (
        <p className="wrap-anywhere self-start text-pretty rounded-md bg-card px-3 py-2">
          <LinkedNote>{state_note}</LinkedNote>
        </p>
      )}
    </header>
  )
}
