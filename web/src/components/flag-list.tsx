import { useState } from "react"
import { flushSync } from "react-dom"
import { useLocation } from "react-router"

import type { FullChallenge } from "@/api"
import { FlagItem } from "@/components/flag-item"
import { RefreshFailure } from "@/components/refresh-failure"
import { Button } from "@/components/ui/button"
import {
  flagElement,
  flagElementId,
  flagsByRelevance,
  linkedFlag,
} from "@/flags"
import { useFlagControl } from "@/hooks/use-flag-control"
import { useFlagTexts } from "@/hooks/use-flag-texts"
import { useLinkedElement } from "@/hooks/use-linked-element"
import { useText } from "@/i18n/language"

const shownAtFirst = 5

/** The most relevant flags, and the others on request, because a client can save many guesses. */
export function FlagList({ challenge }: { challenge: FullChallenge }) {
  const text = useText()
  const { id, flags, findings } = challenge
  const { texts, failure, retry } = useFlagTexts(id, flags)
  const { lastChanged, questions } = useFlagControl()
  const [showsAll, setShowsAll] = useState(false)
  const sorted = flagsByRelevance(flags)
  const { hash } = useLocation()
  const linked = linkedFlag(sorted, hash)?.id
  useLinkedElement(linked && flagElementId(linked))
  const hidesLinked = sorted.slice(shownAtFirst).some(({ id }) => id === linked)
  // A link can name one of the others, and it stays when the address moves on.
  if (hidesLinked && !showsAll) setShowsAll(true)
  // Neither the last change nor an open form goes behind the button.
  const hidesNeeded = sorted
    .slice(shownAtFirst)
    .some((flag) => flag.id === lastChanged || questions.has(flag.id))
  const shown = showsAll || hidesNeeded ? sorted : sorted.slice(0, shownAtFirst)
  const hiddenCount = sorted.length - shown.length

  function showAll() {
    // The button goes away.
    flushSync(() => setShowsAll(true))
    flagElement(sorted[shownAtFirst].id)?.focus()
  }

  return (
    <>
      {failure && (
        <div className="pt-2">
          <RefreshFailure failure={failure} onRetry={retry} />
        </div>
      )}
      <ul className="divide-y">
        {shown.map((flag) => (
          <FlagItem
            challenge={challenge}
            key={flag.id}
            flag={flag}
            flagText={texts.get(flag.id)}
            findings={findings}
          />
        ))}
      </ul>
      {hiddenCount > 0 && (
        <Button variant="ghost" className="-ml-2.5" onClick={showAll}>
          {text.showMoreFlags(hiddenCount)}
        </Button>
      )}
    </>
  )
}
