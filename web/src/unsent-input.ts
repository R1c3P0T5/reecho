type TextField = HTMLInputElement | HTMLTextAreaElement

// The search of the board is kept in the address.
const fields = 'input:not([enterkeyhint="search"]), textarea'

/** What each field held before the user first changed it. */
const valuesBefore = new WeakMap<TextField, string>()

// React keeps `defaultValue` equal to the value of a controlled field, so it tells nothing.
addEventListener(
  "beforeinput",
  ({ target }) => {
    const field = target as TextField
    if (!valuesBefore.has(field)) valuesBefore.set(field, field.value)
  },
  true
)

/** Whether a reload of the page would lose input or an upload. */
export function hasUnsentInput() {
  // What holds the tab open answers this event.
  if (!dispatchEvent(new Event("beforeunload", { cancelable: true }))) {
    return true
  }
  return [...document.querySelectorAll<TextField>(fields)].some(
    (field) =>
      valuesBefore.has(field) && field.value !== valuesBefore.get(field)
  )
}
