import { useEffect, useLayoutEffect, useRef } from "react"

const idPrefix = "card-"
export const cardHandleId = (challengeId: string) => idPrefix + challengeId

const collapsedColumnWith = (challengeId: string) =>
  document.querySelector<HTMLElement>(`[data-card-ids~="${challengeId}"]`)

/** The button of the card's menu, or the collapsed column that holds the card. */
export const cardMenuButton = (challengeId: string) =>
  document
    .getElementById(cardHandleId(challengeId))
    ?.closest("li")
    ?.querySelector<HTMLElement>("[aria-haspopup]") ??
  collapsedColumnWith(challengeId)

/** The card, the collapsed column that holds it, or the page heading once the card is gone. */
export const cardOrHeading = (challengeId: string) =>
  document.getElementById(cardHandleId(challengeId)) ??
  collapsedColumnWith(challengeId) ??
  document.querySelector("h1")

/** Keeps the focus on a card that moves, because each column renders its own. */
export function useCardFocus() {
  const waiting = useRef<string>(undefined)
  const focused = useRef<Element>(undefined)

  useEffect(() => {
    const note = ({ target }: FocusEvent) => {
      const isCard = target instanceof Element && target.id.startsWith(idPrefix)
      focused.current = isCard ? target : undefined
    }
    const forget = () => {
      focused.current = undefined
    }
    addEventListener("focusin", note)
    addEventListener("pointerdown", forget)
    return () => {
      removeEventListener("focusin", note)
      removeEventListener("pointerdown", forget)
    }
  }, [])

  useLayoutEffect(() => {
    const last = focused.current
    if (waiting.current) {
      cardOrHeading(waiting.current)?.focus()
      waiting.current = undefined
    } else if (last && !last.isConnected) {
      focused.current = undefined
      cardOrHeading(last.id.slice(idPrefix.length))?.focus({
        preventScroll: true,
      })
    }
  })

  return {
    /** Focuses the card after the next render. */
    focusCard: (challengeId: string) => {
      waiting.current = challengeId
    },
  }
}
