import { type RefObject, useState } from "react"

/** What decides where a textarea puts its text. */
const textLayout = [
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
  "borderStyle",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "direction",
  "fontFamily",
  "fontSize",
  "fontStyle",
  "fontWeight",
  "fontStretch",
  "fontVariant",
  "fontKerning",
  "fontFeatureSettings",
  "fontVariationSettings",
  "letterSpacing",
  "wordSpacing",
  "lineHeight",
  "tabSize",
  "textAlign",
  "textIndent",
  "textTransform",
  "whiteSpace",
  "wordBreak",
  "overflowWrap",
  "lineBreak",
  "hyphens",
] as const

/** The line that holds the character at the offset, as far to the left as the character. */
function lineOf(field: HTMLTextAreaElement, offset: number) {
  // A textarea does not tell where its characters are, so a hidden copy lays out the same text.
  const style = getComputedStyle(field)
  const mirror = document.createElement("div")
  for (const name of textLayout) mirror.style[name] = style[name]
  const border =
    Number.parseFloat(style.borderLeftWidth) +
    Number.parseFloat(style.borderRightWidth)
  Object.assign(mirror.style, {
    position: "absolute",
    top: "0",
    left: "0",
    visibility: "hidden",
    boxSizing: "border-box",
    // Without the scrollbar, which takes room from the text.
    width: `${field.clientWidth + border}px`,
  })
  mirror.textContent = field.value
  document.body.append(mirror)
  const range = document.createRange()
  range.setStart(mirror.firstChild as Text, offset)
  range.setEnd(mirror.firstChild as Text, offset + 1)
  const character = range.getBoundingClientRect()
  const origin = mirror.getBoundingClientRect()
  mirror.remove()

  const box = field.getBoundingClientRect()
  const height = Number.parseFloat(style.lineHeight)
  const middle = character.top + character.height / 2 - origin.top
  return new DOMRect(
    box.left + character.left - origin.left - field.scrollLeft,
    box.top + middle - height / 2 - field.scrollTop,
    0,
    height
  )
}

/** Puts a popup at a character of a textarea. */
export function useCaretAnchor(
  field: RefObject<HTMLTextAreaElement | null>,
  offset: number | undefined
) {
  // A popup does not see the field scroll, so each scroll gives it a new anchor.
  const [, setScrolls] = useState(0)
  return {
    anchor:
      offset === undefined
        ? undefined
        : {
            get contextElement() {
              return field.current ?? undefined
            },
            getBoundingClientRect: () =>
              field.current
                ? lineOf(field.current, offset)
                : new DOMRect(0, 0, 0, 0),
          },
    /** Tells whether the character is still in sight in the field. */
    followScroll: () => {
      if (!field.current || offset === undefined) return true
      setScrolls((count) => count + 1)
      const line = lineOf(field.current, offset)
      const box = field.current.getBoundingClientRect()
      const middle = line.top + line.height / 2
      return middle > box.top && middle < box.bottom
    },
  }
}
