import { useLayoutEffect, useRef } from "react"

import { cardHandleId } from "@/hooks/use-card-focus"

export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)")
/** The user knows where their own drop goes. */
const ownDrop = { duration: 150, easing: "ease-out" }
/** Enough for the card from its top edge to the end of a one-line title. */
const topPx = 28

export const findCard = (challengeId: string) =>
  document.getElementById(cardHandleId(challengeId))?.closest("li")

/** Whether the top of the card shows in its column and in the window. */
export function isInView(card: HTMLElement) {
  const { left, width, top } = card.getBoundingClientRect()
  if (width === 0) return false
  const x = left + width / 2
  const clips = [
    card.parentElement?.getBoundingClientRect(),
    card.closest("[data-drag-scroll]")?.getBoundingClientRect(),
    new DOMRect(0, 0, innerWidth, innerHeight),
  ]
  return clips.every(
    (clip) =>
      clip &&
      x >= clip.left &&
      x <= clip.right &&
      top >= clip.top - 1 &&
      top + topPx <= clip.bottom
  )
}

/** Slides a copy from `from` to the card, because the columns would clip the card itself. */
export function slide(
  card: HTMLElement,
  from: DOMRect,
  to: DOMRect,
  timing: KeyframeAnimationOptions
) {
  const x = from.left - to.left
  const y = from.top - to.top
  // A collapsed column and a phone's other columns have no place for it.
  if (to.width === 0 || Math.hypot(x, y) < 1) return

  const copy = card.cloneNode(true) as HTMLElement
  for (const element of copy.querySelectorAll("[id]"))
    element.removeAttribute("id")
  copy.inert = true
  copy.ariaHidden = "true"
  Object.assign(copy.style, {
    position: "fixed",
    zIndex: "30",
    left: `${to.left}px`,
    top: `${to.top}px`,
    width: `${to.width}px`,
    // Outside its list, the item would show a marker.
    listStyle: "none",
  })
  document.body.append(copy)
  const hiding = card.animate({ opacity: [0, 0] }, timing)
  const sliding = copy.animate(
    { transform: [`translate(${x}px, ${y}px)`, "none"] },
    timing
  )
  sliding.onfinish = () => copy.remove()

  return {
    copy,
    stop: () => {
      sliding.cancel()
      hiding.cancel()
      copy.remove()
    },
  }
}

/** Shows how a card gets to its new place. */
export function useCardLanding() {
  const waiting = useRef<{ challengeId: string; from: DOMRect }>(undefined)

  useLayoutEffect(() => {
    if (!waiting.current) return
    const { challengeId, from } = waiting.current
    waiting.current = undefined
    const card = findCard(challengeId)
    // An inert column is out of view on a phone.
    if (card && !card.closest("[inert]") && !reducedMotion.matches) {
      slide(card, from, card.getBoundingClientRect(), ownDrop)
    }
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
