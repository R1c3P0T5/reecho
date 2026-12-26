import { useLayoutEffect, useRef } from "react"
import { createPortal } from "react-dom"

import type { EventActor } from "@/api"
import { EventActorLabel } from "@/components/event-actor-label"
import { onEveryFrame } from "@/frame-loop"
import {
  findCard,
  isInView,
  reducedMotion,
  slide,
} from "@/hooks/use-card-landing"
import { useStableCallback } from "@/hooks/use-stable-callback"

/** Slower than an own drop, so that the eye can follow from where to where. */
const slideTiming = { duration: 450, easing: "ease-in-out" }
const shownMs = 2_000
const fadeMs = 200
/** Keeps the tag above the title, which the padding of the card puts 9 px below its top. */
const overlapPx = 7
const insetPx = 8

type Props = {
  challengeId: string
  actor: EventActor
  /** Where the card was, unset when that was out of view. */
  from?: DOMRect
  onDone: () => void
}

/** Slides the card to its new place and names who moved it, unless that place is out of view. */
export function OtherMove({ challengeId, actor, from, onDone }: Props) {
  const tag = useRef<HTMLDivElement>(null)
  const done = useStableCallback(onDone)

  useLayoutEffect(() => {
    const label = tag.current
    if (!label) return
    let sliding: ReturnType<typeof slide>
    let isFirst = true

    // The column and the page can scroll meanwhile, and a filter can take the card away.
    const stopFollowing = onEveryFrame(() => {
      const card = findCard(challengeId)
      if (!card) return done
      const inView = isInView(card)
      if (isFirst && !inView) return done
      const to = card.getBoundingClientRect()
      const start = isFirst && !reducedMotion.matches ? from : undefined
      isFirst = false
      const at =
        start ??
        (sliding?.copy.isConnected ? sliding.copy.getBoundingClientRect() : to)
      return () => {
        if (start) sliding = slide(card, start, to, slideTiming)
        Object.assign(label.style, {
          // A column can reach past the edge of the window.
          left: `${Math.min(at.left + to.width, innerWidth) - insetPx}px`,
          top: `${at.top + overlapPx}px`,
          maxWidth: `${to.width - 2 * insetPx}px`,
          visibility: inView ? "visible" : "hidden",
        })
      }
    })

    const fading = label.animate(
      { opacity: [1, 0] },
      {
        delay: shownMs,
        duration: reducedMotion.matches ? 0 : fadeMs,
        fill: "forwards",
      }
    )
    fading.onfinish = done

    return () => {
      stopFollowing()
      fading.cancel()
      sliding?.stop()
    }
  }, [challengeId, from, done])

  return createPortal(
    <div
      ref={tag}
      aria-hidden="true"
      data-mover
      className="supporting-text pointer-events-none invisible fixed z-35 max-md:z-50 max-md:[body:has([data-dragged-card])_&]:z-35 w-max -translate-x-full -translate-y-full rounded-md border floating-popover border-foreground px-1.5 py-0.5 text-foreground leading-4 shadow-sm"
    >
      <EventActorLabel actor={actor} />
    </div>,
    document.body
  )
}
