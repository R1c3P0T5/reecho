import { useLayoutEffect, useRef } from "react"

import { cardHandleId } from "@/hooks/use-card-focus"

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)")
const durationMs = 150

const findCard = (challengeId: string) =>
  document.getElementById(cardHandleId(challengeId))?.closest("li")

/** Slides a copy from `from` to the card, because the columns would clip the card itself. */
function slide(card: HTMLElement, from: DOMRect) {
  const to = card.getBoundingClientRect()
  const x = from.left - to.left
  const y = from.top - to.top
  // A collapsed column and a phone's other columns have no place for it.
  if (to.width === 0 || Math.hypot(x, y) < 1) return

  const copy = card.cloneNode(true) as HTMLElement
  for (const element of copy.querySelectorAll("[id]"))
    element.removeAttribute("id")
  copy.inert = true
  Object.assign(copy.style, {
    position: "fixed",
    zIndex: "40",
    left: `${to.left}px`,
    top: `${to.top}px`,
    width: `${to.width}px`,
  })
  document.body.append(copy)
  card.animate({ opacity: [0, 0] }, durationMs)
  copy.animate(
    { transform: [`translate(${x}px, ${y}px)`, "none"] },
    { duration: durationMs, easing: "ease-out" }
  ).onfinish = () => copy.remove()
}

/** Shows how a card gets to its new place. */
export function useCardLanding() {
  const waiting = useRef<{ challengeId: string; from: DOMRect }>(undefined)

  useLayoutEffect(() => {
    if (!waiting.current) return
    const { challengeId, from } = waiting.current
    waiting.current = undefined
    const card = findCard(challengeId)
    if (card && !reducedMotion.matches) slide(card, from)
  })

  return {
    /** Slides the card after the next render, from where the pointer let go of it or from its place until now. */
    landCard: (challengeId: string, droppedAt?: DOMRect) => {
      if (waiting.current?.challengeId === challengeId) return
      const from = droppedAt ?? findCard(challengeId)?.getBoundingClientRect()
      if (from) waiting.current = { challengeId, from }
    },
  }
}
