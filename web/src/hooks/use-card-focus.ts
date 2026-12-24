import { useLayoutEffect, useRef } from "react"

export const cardHandleId = (challengeId: string) => `card-${challengeId}`

/** The card, or the page heading once the card is gone. */
export const cardOrHeading = (challengeId: string) =>
  document.getElementById(cardHandleId(challengeId)) ??
  document.querySelector("h1")

/** Keeps the focus on a card that moves, because each column renders its own. */
export function useCardFocus() {
  const waiting = useRef<string>(undefined)

  useLayoutEffect(() => {
    if (!waiting.current) return
    cardOrHeading(waiting.current)?.focus()
    waiting.current = undefined
  })

  return {
    /** Focuses the card after the next render. */
    focusCard: (challengeId: string) => {
      waiting.current = challengeId
    },
  }
}
