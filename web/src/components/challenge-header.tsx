import type { ReactNode } from "react"
import { useLocation } from "react-router"

import type { Challenge, ChallengeState, FullChallenge } from "@/api"
import { boardAddress } from "@/board-address"
import { Assignees } from "@/components/assignees"
import { BackLink } from "@/components/back-link"
import { CTFdOrigin } from "@/components/ctfd-origin"
import { LinkedNote } from "@/components/linked-note"
import { PageHeading } from "@/components/page-heading"
import { StateMenu } from "@/components/state-menu"
import { TimeSince } from "@/components/time-since"
import { UntrustedText } from "@/components/untrusted-text"
import { useCompetition } from "@/hooks/use-competition"
import { useText } from "@/i18n/language"

type Props = {
  challenge: FullChallenge
  /** The menu beside the name. */
  actions: ReactNode
  /** Changes the name and the other details. */
  editButton: ReactNode
  /** Opens the list of its updates. */
  versionsButton: ReactNode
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
  versionsButton,
  onMove,
  onAssign,
  onUnassign,
}: Props) {
  const text = useText()
  const location = useLocation()
  const { competition } = useCompetition()
  const { name, category, points, state_since, state_note } = challenge
  return (
    <header className="flex min-w-0 flex-col gap-2">
      <BackLink to={boardAddress(competition, location)}>{text.board}</BackLink>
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
        {versionsButton}
      </div>
      {state_note && (
        <p className="wrap-anywhere self-start text-pretty rounded-md bg-card px-3 py-2">
          <LinkedNote>{state_note}</LinkedNote>
        </p>
      )}
    </header>
  )
}
