import {
  type PointerEvent,
  type ReactNode,
  type SyntheticEvent,
  useEffect,
  useRef,
  useState,
} from "react"

import { MemberCardPopup } from "@/components/member-card-popup"
import { Popover } from "@/components/ui/popover"
import { SharesMemberCard } from "@/hooks/use-shares-member-card"

/** As long as the names with a card of their own take. */
const openMs = 300
const closeMs = 150

type Card = { name: HTMLElement; userId: string; isPressed: boolean }

/**
 * One card for all the member names inside, for long lists: a card for each
 * row makes them slow to show. The names are no stops for the Tab key.
 */
export function SharedMemberCard({ children }: { children: ReactNode }) {
  const [card, setCard] = useState<Card>()
  const [open, setOpen] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  function show(next: Card) {
    clearTimeout(timer.current)
    setCard(next)
    setOpen(true)
  }

  function close() {
    clearTimeout(timer.current)
    setOpen(false)
  }

  function stay() {
    clearTimeout(timer.current)
  }

  function closeSoon() {
    stay()
    // A press keeps the card until another press.
    if (!card?.isPressed) timer.current = setTimeout(close, closeMs)
  }

  function enter(event: PointerEvent) {
    const name = nameAt(event)
    if (!name || event.pointerType === "touch") return
    stay()
    if (open && card?.name === name) return
    timer.current = setTimeout(
      () => show({ ...cardOf(name), isPressed: false }),
      openMs
    )
  }

  function leave(event: PointerEvent) {
    const name = nameAt(event)
    if (name && !name.contains(event.relatedTarget as Node)) closeSoon()
  }

  return (
    <SharesMemberCard value>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the events come from the buttons */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: a button clicks from the keyboard too */}
      <div
        className="contents"
        onPointerOver={enter}
        onPointerOut={leave}
        onClick={(event) => {
          const name = nameAt(event)
          if (!name) return
          // A press of the control under the name ends what the hover began.
          if (name.dataset.hoverOnly) close()
          else show({ ...cardOf(name), isPressed: true })
        }}
      >
        {children}
      </div>
      <Popover
        open={open}
        onOpenChange={(next, { event, reason }) => {
          // A press on the open name keeps its card.
          const isOnName = card?.name.contains(event.target as Node)
          if (!next && !(reason === "outside-press" && isOnName)) close()
        }}
      >
        {card && (
          <MemberCardPopup
            userId={card.userId}
            anchor={card.name}
            // A card that only the pointer opened leaves the focus where it is.
            initialFocus={card.isPressed}
            finalFocus={card.isPressed ? () => card.name : false}
            onPointerEnter={stay}
            onPointerLeave={closeSoon}
            onLeave={close}
          />
        )}
      </Popover>
    </SharesMemberCard>
  )
}

const nameAt = ({ target }: SyntheticEvent) =>
  (target as Element).closest<HTMLElement>("[data-member]") ?? undefined

const cardOf = (name: HTMLElement) => ({
  name,
  userId: name.dataset.member ?? "",
})
