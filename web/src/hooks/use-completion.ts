import { type KeyboardEvent, type RefObject, useId, useState } from "react"

import { useCaretAnchor } from "@/hooks/use-caret-anchor"
import { isComposing, shortcutKey } from "@/shortcut"

/** What is being typed after a sign, and the part of the text that an entry would replace. */
export type TypedSign = { start: number; end: number; typed: string }

type Source<Entry> = {
  /** The sign that is being typed at the caret. */
  signAt: (text: string, caret: number) => TypedSign | undefined
  /** The entries for the typed text, in the order of the list. */
  matching: (typed: string) => readonly Entry[]
  /** The text that stands for the entry. */
  write: (entry: Entry) => string
  /** Whether the typed text is all of the entry already. */
  isWritten: (entry: Entry, typed: string) => boolean
}

export function useCompletion<Entry>(
  field: RefObject<HTMLTextAreaElement | null>,
  value: string,
  { signAt, matching, write, isWritten }: Source<Entry>
) {
  const listId = useId()
  /** Unset while the field has no caret. */
  const [caret, setCaret] = useState<number>()
  /** The text of the active entry, because the list can change while it is open. */
  const [active, setActive] = useState<string>()
  /** Where the sign is that typing has opened the list for. */
  const [openAt, setOpenAt] = useState<number>()
  /** Where the sign is whose list Escape closed. */
  const [dismissed, setDismissed] = useState<number>()

  const sign = caret === undefined ? undefined : signAt(value, caret)
  const found =
    sign && sign.start === openAt && openAt !== dismissed
      ? matching(sign.typed)
      : []
  const activeIndex = Math.max(
    found.findIndex((entry) => write(entry) === active),
    0
  )
  const { anchor, followScroll } = useCaretAnchor(
    field,
    found.length > 0 ? sign?.start : undefined
  )

  /** Follows the caret, which closes the list when it leaves the sign. Gives where the sign is. */
  function track() {
    if (!field.current) return
    const { value, selectionStart, selectionEnd } = field.current
    const next = selectionStart === selectionEnd ? selectionStart : undefined
    setCaret(next)
    const at = next === undefined ? undefined : signAt(value, next)?.start
    if (next !== undefined && at === undefined) setDismissed(undefined)
    setOpenAt((open) => (open === at ? open : undefined))
    return at
  }

  function choose(entry: Entry) {
    const element = field.current
    if (!element || !sign) return
    const next = element.value.charAt(sign.end)
    const space = /^[\s\p{P}]/u.test(next) ? "" : " "
    element.focus()
    element.setSelectionRange(sign.start, sign.end)
    // Setting the value would clear the undo steps of the browser.
    document.execCommand("insertText", false, `${write(entry)}${space}`)
    setOpenAt(undefined)
    // The caret goes past a space that was there already.
    const after = element.selectionStart + (next === " " ? 1 : 0)
    element.setSelectionRange(after, after)
  }

  /** Tells whether the list took the key. */
  function pressKey(event: KeyboardEvent) {
    const { key, shiftKey, ctrlKey, metaKey, altKey } = event
    // While an input method composes, Enter and the arrows are its own.
    if (isComposing(event)) return false
    // The shortcut sends the text, so the list closes and takes no key.
    if (shortcutKey(event) === "ENTER") setOpenAt(undefined)
    if (ctrlKey || metaKey || altKey) return false
    if (!sign || found.length === 0) return false
    if (key === "ArrowDown" || key === "ArrowUp") {
      const step = key === "ArrowDown" ? 1 : -1
      setActive(
        write(found[(activeIndex + step + found.length) % found.length])
      )
    } else if (key === "Enter" && isWritten(found[activeIndex], sign.typed)) {
      // It is written out, so Enter is for a new line.
      return false
    } else if ((key === "Enter" || key === "Tab") && !shiftKey) {
      choose(found[activeIndex])
    } else if (key === "Escape") {
      setDismissed(sign.start)
    } else return false
    event.preventDefault()
    event.stopPropagation()
    return true
  }

  return {
    listId,
    anchor,
    typed: sign?.typed ?? "",
    found,
    activeIndex,
    setActive: (index: number) => setActive(write(found[index])),
    choose,
    pressKey,
    type: () => {
      setOpenAt(track())
      if (!field.current) return
      const { value, selectionEnd } = field.current
      const [first] = matching(signAt(value, selectionEnd)?.typed ?? "")
      setActive(first && write(first))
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

export type Completion<Entry> = ReturnType<typeof useCompletion<Entry>>

type OfField = Pick<
  Completion<unknown>,
  "listId" | "activeIndex" | "pressKey" | "type" | "track" | "leave" | "scroll"
> & { found: readonly unknown[] }

/** Gives a field the lists of several signs, of which one at most is open. */
export function fieldCompletion(completions: OfField[]) {
  const open = completions.find(({ found }) => found.length > 0)
  return {
    pressKey: (event: KeyboardEvent) =>
      completions.some((each) => each.pressKey(event)),
    props: {
      onInput: () => {
        for (const each of completions) each.type()
      },
      onSelect: () => {
        for (const each of completions) each.track()
      },
      onBlur: () => {
        for (const each of completions) each.leave()
      },
      onScroll: () => {
        for (const each of completions) each.scroll()
      },
      "aria-autocomplete": open && ("list" as const),
      "aria-controls": open?.listId,
      "aria-activedescendant": open && `${open.listId}-${open.activeIndex}`,
    },
  }
}
