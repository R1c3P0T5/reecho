import type { RefObject } from "react"

import { buttonVariants } from "@/components/ui/button"
import { useText } from "@/i18n/language"

export const mainContentId = "main-content"

/** The first stop of the keyboard, past the navigation. It shows while it has the focus. */
export function SkipLink({
  target,
}: {
  target: RefObject<HTMLElement | null>
}) {
  const text = useText()
  return (
    <a
      href={`#${mainContentId}`}
      // Following the link would change the address, which the pages read.
      onClick={(event) => {
        event.preventDefault()
        target.current?.focus()
      }}
      className={buttonVariants({
        variant: "secondary",
        className:
          "sr-only transition-none focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:h-10 focus:px-3",
      })}
    >
      {text.skipToContent}
    </a>
  )
}
