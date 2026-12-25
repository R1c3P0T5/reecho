import type { KeyboardEvent } from "react"

import { isComposing, shortcutKey } from "@/shortcut"

/** Ctrl+Enter or ⌘+Enter in a field with several lines sends its form, as its button does. */
export function submitOnShortcut(
  // Base UI types the control of every field as an input.
  event: KeyboardEvent<HTMLInputElement>
) {
  const { form } = event.currentTarget
  if (!form || isComposing(event) || shortcutKey(event) !== "ENTER") return
  event.preventDefault()
  send(form, event)
}

/**
 * In a field of one line that wraps, Enter sends the form as the shortcut does.
 * No Enter breaks the line.
 */
export function submitOnEnter(event: KeyboardEvent<HTMLInputElement>) {
  const { form } = event.currentTarget
  if (!form || isComposing(event) || event.key !== "Enter") return
  event.preventDefault()
  const { shiftKey, ctrlKey, metaKey, altKey } = event
  const isAlone = !(shiftKey || ctrlKey || metaKey || altKey)
  if (isAlone || shortcutKey(event) === "ENTER") send(form, event)
}

function send(form: HTMLFormElement, { repeat }: KeyboardEvent) {
  const button = form.querySelector<HTMLElement>('[type="submit"]')
  // The button stays focusable while it is disabled, which requestSubmit() does not see.
  if (repeat || button?.matches(':disabled, [aria-disabled="true"]')) return
  form.requestSubmit(button)
}
