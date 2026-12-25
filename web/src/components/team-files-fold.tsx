import { ChevronRightIcon } from "lucide-react"
import { type ReactNode, useState } from "react"

import type { FullChallenge } from "@/api"
import { useIsWide } from "@/hooks/use-is-wide"
import { useText } from "@/i18n/language"

type Props = { challenge: FullChallenge; children: ReactNode }

/** Folds the team files away on a narrow screen. On a wide one they are part of the side. */
export function TeamFilesFold({ challenge, children }: Props) {
  const text = useText().attachments
  const isWide = useIsWide()
  const [isOpen, setIsOpen] = useState(false)
  const count = challenge.attachments.filter(
    ({ source }) => source === "team"
  ).length
  return (
    <details
      open={isWide || isOpen}
      onToggle={(event) => {
        if (!isWide) setIsOpen(event.currentTarget.open)
      }}
      className="group min-w-0"
    >
      <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-10 xl:hidden [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon className="size-4 group-open:rotate-90" />
        {text.titles.team}
        <span className="font-normal text-muted-foreground tabular-nums">
          {count}
        </span>
      </summary>
      {/* The summary is the visible title on a narrow screen. A chosen file keeps the fold open. */}
      <div
        className="max-xl:pt-2 max-xl:[&_h2]:sr-only max-xl:[&_header]:justify-end"
        onInput={() => setIsOpen(true)}
      >
        {children}
      </div>
    </details>
  )
}
