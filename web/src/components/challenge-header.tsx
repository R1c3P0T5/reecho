import type { ReactNode } from "react"

import type { FullChallenge } from "@/api"
import { ChallengeAuthor } from "@/components/challenge-author"
import { ChallengeFacts } from "@/components/challenge-facts"
import { CTFdOrigin } from "@/components/ctfd-origin"
import { PageHeading } from "@/components/page-heading"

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
  const { name } = challenge
  return (
    <header className="flex min-w-0 flex-col gap-2">
      <div className="flex items-start justify-between gap-4">
        <PageHeading>{name}</PageHeading>
        <div className="flex shrink-0 items-center gap-1">
          {editButton}
          {actions}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-muted-foreground empty:hidden">
        <ChallengeFacts challenge={challenge} />
        {challenge.author && <ChallengeAuthor author={challenge.author} />}
        {challenge.managed_by === "platform" && (
          <CTFdOrigin challenge={challenge} />
        )}
        {versionsButton}
      </div>
    </header>
  )
}
