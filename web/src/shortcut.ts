import type { KeyboardEvent } from "react"

const isApple = /^(Mac|iP)/.test(navigator.platform)

/** Whether an input method composes, which takes the keys for itself. */
export function isComposing({ nativeEvent }: KeyboardEvent) {
  // Safari ends the composition before the Enter that ends it, which has the code 229.
  return nativeEvent.isComposing || nativeEvent.keyCode === 229
}

/** The key pressed together with Ctrl, or with Command on Apple systems. */
export function shortcutKey(
  event: Pick<
    KeyboardEvent,
    "key" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey"
  >
) {
  const { ctrlKey, metaKey, altKey, shiftKey } = event
  const isShortcut = isApple ? metaKey && !ctrlKey : ctrlKey && !metaKey
  return isShortcut && !altKey && !shiftKey ? event.key.toUpperCase() : null
}

export function shortcutName(key: string) {
  return isApple ? `⌘${key}` : `Ctrl+${key}`
}

/** The value of aria-keyshortcuts. */
export function shortcutKeys(key: string) {
  return `${isApple ? "Meta" : "Control"}+${key}`
}
