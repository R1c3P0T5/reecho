import type { RefObject } from "react"

import type { BoardChallenge } from "@/api"
import { useChallengeInView } from "@/hooks/use-challenge-in-view"
import { useCompletion } from "@/hooks/use-completion"
import {
  isWrittenReference,
  matchingReferences,
  referenceAt,
  writtenReference,
} from "@/references"

/** Offers after # the findings of the challenge in view, then the other given challenges. */
export function useReferenceCompletion(
  field: RefObject<HTMLTextAreaElement | null>,
  value: string,
  challenges: readonly BoardChallenge[]
) {
  const current = useChallengeInView()
  const match = (typed: string) =>
    matchingReferences(
      current?.findings ?? [],
      challenges.filter(({ id }) => id !== current?.id),
      typed
    )
  const completion = useCompletion(field, value, {
    signAt: referenceAt,
    matching: (typed) => match(typed).entries,
    write: writtenReference,
    isWritten: isWrittenReference,
  })
  return {
    ...completion,
    leftOut: completion.found.length > 0 ? match(completion.typed).leftOut : 0,
  }
}

export type ReferenceCompletion = ReturnType<typeof useReferenceCompletion>
