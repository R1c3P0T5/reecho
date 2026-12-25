import {
  createContext,
  type KeyboardEvent,
  type RefObject,
  useContext,
  useId,
  useState,
} from "react"

import { useCaretAnchor } from "@/hooks/use-caret-anchor"
import { matchingNames, mentionAt } from "@/mentions"

/** The names that the fields below offer after @. Without any, they offer nothing. */
export const MentionableNames = createContext<readonly string[]>([])

export function useMentionCompletion(
  field: RefObject<HTMLTextAreaElement | null>,
  value: string
) {
  const names = useContext(MentionableNames)
  const listId = useId()
  /** Unset while the field has no caret. */
  const [caret, setCaret] = useState<number>()
  const [active, setActive] = useState(0)
  /** Where the mention starts that typing has opened the list for. */
  const [openAt, setOpenAt] = useState<number>()
  /** Where the mention starts whose list Escape closed. */
  const [dismissed, setDismissed] = useState<number>()

  const mention = caret === undefined ? undefined : mentionAt(value, caret)
  const found =
    mention && mention.start === openAt && openAt !== dismissed
      ? matchingNames(names, mention.typed)
      : []
  const activeIndex = Math.min(active, found.length - 1)
  const { anchor, followScroll } = useCaretAnchor(
    field,
    found.length > 0 ? mention?.start : undefined
  )

  /** Follows the caret, which closes the list when it leaves the mention. Gives where its mention starts. */
  function track() {
    if (!field.current) return
    const { value, selectionStart, selectionEnd } = field.current
    const next = selectionStart === selectionEnd ? selectionStart : undefined
    setCaret(next)
    const at = next === undefined ? undefined : mentionAt(value, next)?.start
    if (next !== undefined && at === undefined) setDismissed(undefined)
    setOpenAt((open) => (open === at ? open : undefined))
    return at
  }

  function choose(name: string) {
    const element = field.current
    if (!element || !mention) return
    const next = element.value.charAt(mention.end)
    const space = /^[\s\p{P}]/u.test(next) ? "" : " "
    element.focus()
    element.setSelectionRange(mention.start, mention.end)
    // Setting the value would clear the undo steps of the browser.
    document.execCommand("insertText", false, `@${name}${space}`)
    setOpenAt(undefined)
    // The caret goes past a space that was there already.
    const after = element.selectionStart + (next === " " ? 1 : 0)
    element.setSelectionRange(after, after)
  }

  /** Tells whether the list took the key. */
  function pressKey(event: KeyboardEvent) {
    const { key, shiftKey, ctrlKey, metaKey, altKey } = event
    // While an input method composes, Enter and the arrows are its own.
    // Safari ends the composition before the Enter that ends it, which has the code 229.
    const isComposing =
      event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229
    if (isComposing || ctrlKey || metaKey || altKey) return false
    if (found.length === 0) return false
    if (key === "ArrowDown" || key === "ArrowUp") {
      const step = key === "ArrowDown" ? 1 : -1
      setActive((activeIndex + step + found.length) % found.length)
    } else if (
      key === "Enter" &&
      mention?.typed.toLowerCase() === found[activeIndex].toLowerCase()
    ) {
      // The name is written out, so Enter is for a new line.
      return false
    } else if ((key === "Enter" || key === "Tab") && !shiftKey) {
      choose(found[activeIndex])
    } else if (key === "Escape") {
      setDismissed(mention?.start)
    } else return false
    event.preventDefault()
    event.stopPropagation()
    return true
  }

  return {
    listId,
    anchor,
    found,
    activeIndex,
    setActive,
    choose,
    pressKey,
    type: () => {
      setActive(0)
      setOpenAt(track())
    },
    track,
    scroll: () => {
      if (!followScroll()) setOpenAt(undefined)
    },
    leave: () => {
      setCaret(undefined)
      setOpenAt(undefined)
    },
  }
}

export type MentionCompletion = ReturnType<typeof useMentionCompletion>
