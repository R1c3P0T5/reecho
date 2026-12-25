import { type ClipboardEvent, type RefObject, useRef } from "react"

import { useOverflow } from "@/hooks/use-overflow"
import { useText } from "@/i18n/language"
import { codePointOf } from "@/visible-text"

type Props = {
  children: string
  /** The element that holds the flag and nothing else. */
  ref?: RefObject<HTMLElement | null>
}

/** Shows every character of a flag. Whatever the user copies is the stored text. */
export function FlagText({ children: flagText, ref }: Props) {
  const text = useText()
  const area = useRef<HTMLDivElement>(null)
  const scrolls = useOverflow(area, "height")
  return (
    <div className="min-w-0 flex-1">
      <div
        ref={area}
        {...(scrolls && {
          role: "group",
          "aria-label": text.flag,
          // The keyboard scrolls it.
          tabIndex: 0,
        })}
        // Half a line shows that more follows.
        className="max-h-37.5 overflow-y-auto rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <code
          ref={ref}
          onCopy={copyStoredText}
          className="wrap-anywhere block whitespace-pre-wrap font-mono supporting-text leading-5"
        >
          {flagText.split(unclearCharacters).map((part, index) =>
            index % 2 === 0 ? (
              part
            ) : (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: the parts of a text have no identity
                key={index}
                data-code-point={codePointOf(part)}
                className="before:content-['['_attr(data-code-point)_']']"
              >
                {part}
              </span>
            )
          )}
        </code>
      </div>
      {hasOtherLetters(flagText) && (
        <p className="text-muted-foreground">{text.flagNotAscii}</p>
      )}
    </div>
  )
}

/** Those that show as nothing or as a space, other than the plain space. */
const unclearCharacters =
  /((?! )[\p{Cc}\p{Cf}\p{Z}\p{Default_Ignorable_Code_Point}\u2800])/u

const hasOtherLetters = (flagText: string) =>
  flagText
    .split(unclearCharacters)
    .some((part, index) => index % 2 === 0 && /\P{ASCII}/u.test(part))

const withoutSpace = (text: string) => text.replace(/\s/g, "")

/** The browser would copy a no-break space as a plain one. */
function copyStoredText(event: ClipboardEvent<HTMLElement>) {
  const selection = getSelection()
  if (!selection?.rangeCount) return
  const part = selection.getRangeAt(0).cloneRange()
  const flag = document.createRange()
  flag.selectNodeContents(event.currentTarget)
  if (part.compareBoundaryPoints(Range.START_TO_START, flag) < 0) {
    part.setStart(flag.startContainer, flag.startOffset)
  }
  if (part.compareBoundaryPoints(Range.END_TO_END, flag) > 0) {
    part.setEnd(flag.endContainer, flag.endOffset)
  }
  // A triple click selects up to the next element, which adds a line break.
  const selectsOnlyFlag =
    withoutSpace(selection.toString()) === withoutSpace(part.toString())
  if (!selectsOnlyFlag) return
  event.clipboardData.setData("text/plain", part.toString())
  event.preventDefault()
}
