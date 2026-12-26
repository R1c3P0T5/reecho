import {
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"

import {
  type BoardChallenge,
  type ChallengeState,
  challengeStates,
} from "@/api"
import { followEdges } from "@/edge-turn"
import { useStableCallback } from "@/hooks/use-stable-callback"
import { followPress, type Position } from "@/pointer-drag"

export type CardDrag = {
  challengeId: string
  /** The state that the card would move to. Unset outside the board. */
  over?: ChallengeState
  /** Where the pointer picked the card up. Unset when the keyboard moves it. */
  origin?: DOMRect
}

/** The events of the link that a card is dragged by. */
export type DragHandle = {
  onPress: (event: PointerEvent, challenge: BoardChallenge) => void
  onKey: (event: KeyboardEvent, challenge: BoardChallenge) => void
  onBlur: (challenge: BoardChallenge) => void
}

/** The up and down arrows do nothing, but would scroll the board under a held card. */
const heldKeys = [
  " ",
  "Enter",
  "Escape",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
]

function stateAt({ x, y }: Position) {
  const target = document
    .elementFromPoint(x, y)
    ?.closest<HTMLElement>("[data-drop-state]")
  return challengeStates.find((state) => state === target?.dataset.dropState)
}

/**
 * Drags cards between elements with `data-drop-state`. `onDrop` gets no state when the card goes back.
 * `onClick` follows a card that was lifted and let go where it was.
 * `onTurn` asks for the neighbouring page of a `[data-turns-at-edge]` area.
 */
export function useCardDrag(
  onDrop: (challengeId: string, to?: ChallengeState) => void,
  onTurn: (step: -1 | 1) => void,
  onClick: () => void
) {
  const [drag, setDrag] = useState<CardDrag>()
  /** Follows the pointer without rendering. */
  const draggedCard = useRef<HTMLDivElement>(null)
  const cancelPress = useRef<() => void>(undefined)
  const reportDrop = useStableCallback(onDrop)
  const turn = useStableCallback(onTurn)
  const reportClick = useStableCallback(onClick)

  useEffect(() => () => cancelPress.current?.(), [])

  function finish(challengeId: string, to?: ChallengeState) {
    setDrag(undefined)
    reportDrop(challengeId, to)
  }

  const onPress = useStableCallback(
    (event: PointerEvent, { id }: BoardChallenge) => {
      if (event.button !== 0 || !event.isPrimary) return
      const card = event.currentTarget.closest("li")
      if (!card) return
      // Read now, because others' moves can shift the card before the lift.
      const origin = card.getBoundingClientRect()
      cancelPress.current?.()
      const turnAtEdge = followEdges(turn)
      cancelPress.current = followPress(event.nativeEvent, {
        onLift: () => setDrag({ challengeId: id, origin }),
        onFrame: (position, moved) => {
          turnAtEdge(position, moved)
          if (draggedCard.current) {
            draggedCard.current.style.transform = `translate(${moved.x}px, ${moved.y}px)`
          }
          const over = stateAt(position)
          setDrag((current) =>
            current && current.over !== over ? { ...current, over } : current
          )
        },
        onDrop: (position) => finish(id, stateAt(position)),
        onClick: () => {
          setDrag(undefined)
          reportClick()
        },
        onCancel: () => finish(id),
      })
    }
  )

  const isHeldByKeyboard = (id: string) =>
    drag?.challengeId === id && !drag.origin

  const onKey = useStableCallback(
    (event: KeyboardEvent, { id, state }: BoardChallenge) => {
      if (!drag || !isHeldByKeyboard(id)) {
        if (event.key !== " " || drag) return
        event.preventDefault()
        return setDrag({ challengeId: id, over: state })
      }
      if (!heldKeys.includes(event.key)) return
      event.preventDefault()
      if (event.key === " " || event.key === "Enter")
        return finish(id, drag.over)
      if (event.key === "Escape") return finish(id)
      const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 }
      const from = challengeStates.indexOf(drag.over ?? state)
      const over = challengeStates[from + (steps[event.key] ?? 0)]
      if (over) setDrag({ challengeId: id, over })
    }
  )

  const onBlur = useStableCallback(({ id }: BoardChallenge) => {
    if (isHeldByKeyboard(id)) finish(id)
  })

  const handle: DragHandle = useMemo(
    () => ({ onPress, onKey, onBlur }),
    [onPress, onKey, onBlur]
  )
  return { drag, draggedCard, handle }
}
