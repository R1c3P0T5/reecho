import type { ReactNode } from "react"
import { useLocation } from "react-router"

import type { FullChallenge } from "@/api"
import { boardAddress } from "@/board-address"
import { BackLink } from "@/components/back-link"
import { CTFdOrigin } from "@/components/ctfd-origin"
import { PageHeading } from "@/components/page-heading"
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
}

export function ChallengeHeader({
  challenge,
  actions,
  editButton,
  versionsButton,
}: Props) {
  const text = useText()
  const location = useLocation()
  const { competition } = useCompetition()
  const { name } = challenge
  return (
    <header className="flex min-w-0 flex-col gap-2">
      <BackLink to={boardAddress(competition, location)}>{text.board}</BackLink>
      <div className="flex items-start justify-between gap-4">
        <PageHeading>{name}</PageHeading>
        <div className="flex shrink-0 items-center gap-1">
          {editButton}
          {actions}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-muted-foreground empty:hidden">
        {challenge.managed_by === "ctfd" && (
          <CTFdOrigin challenge={challenge} />
        )}
        {versionsButton}
      </div>
    </header>
  )
}
