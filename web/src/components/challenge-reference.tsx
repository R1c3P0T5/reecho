import type { ReactNode } from "react"

import { ChallengeLink } from "@/components/challenge-link"
import { StateLabel } from "@/components/state-label"
import { useBoardChallenges } from "@/hooks/use-board-challenges"

type Props = {
  id: string
  /** The text of the link, which can hold an old name. */
  children: ReactNode
}

/** A challenge that the reader can open, as it is now. Of another one there is only the typed text. */
export function ChallengeReference({ id, children }: Props) {
  const challenge = useBoardChallenges().find((each) => each.id === id)
  if (!challenge) return children
  return (
    <>
      <ChallengeLink
        challenge={challenge}
        className="underline decoration-muted-foreground underline-offset-3 hover:decoration-current"
      />{" "}
      <span className="*:align-bottom">
        <StateLabel state={challenge.state} />
      </span>
    </>
  )
}
