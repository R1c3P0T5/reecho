import { ChevronRightIcon } from "lucide-react"
import { type ReactNode, useState } from "react"
import { useLocation } from "react-router"

import { flagsHeadingId } from "@/flags"
import { useIsWide } from "@/hooks/use-is-wide"
import { useText } from "@/i18n/language"

/** Keeps the further properties out of the way on a narrow screen. On a wide one they are part of the side. */
export function PropertyFold({ children }: { children: ReactNode }) {
  const text = useText()
  const isWide = useIsWide()
  const { hash, key } = useLocation()
  const namesFlags = hash === `#${flagsHeadingId}`
  const [isOpen, setIsOpen] = useState(namesFlags)
  // A link to the flags opens it, also when it is followed again.
  const [followed, setFollowed] = useState(key)
  if (followed !== key) {
    setFollowed(key)
    if (namesFlags) setIsOpen(true)
  }
  return (
    <details
      open={isWide || isOpen}
      onToggle={(event) => {
        if (!isWide) setIsOpen(event.currentTarget.open)
      }}
      className="group min-w-0"
    >
      <summary className="flex cursor-pointer list-none xl:hidden items-center gap-1.5 rounded-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon className="size-4 group-open:rotate-90" />
        {text.moreProperties}
      </summary>
      {/* What someone types here stays in sight when the screen gets narrow. */}
      <div className="max-xl:pt-4" onInput={() => setIsOpen(true)}>
        {children}
      </div>
    </details>
  )
}
