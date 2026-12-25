import { cn } from "cn"
import { ChevronRightIcon } from "lucide-react"
import { type ReactNode, useContext, useState } from "react"

import type { FullChallenge } from "@/api"
import { DeletedChallenge } from "@/components/challenge-fieldset"
import { useIsWide } from "@/hooks/use-is-wide"
import { useText } from "@/i18n/language"
import { liveTeamFiles } from "@/team-file-names"

type Props = { challenge: FullChallenge; children: ReactNode }

/** Folds the team files away on a narrow screen. On a wide one they are part of the side. */
export function TeamFilesFold({ challenge, children }: Props) {
  const text = useText().attachments
  const isWide = useIsWide()
  const [isOpen, setIsOpen] = useState(false)
  const count = liveTeamFiles(challenge).length
  const isEmpty = count === 0
  const isDeleted = useContext(DeletedChallenge)
  // Without a file it shows the heading and the upload button, and stays open when the first arrives.
  if (isEmpty && !isOpen) setIsOpen(true)
  // A deleted challenge takes no file, so that the heading would stand alone.
  if (isDeleted && isEmpty) return null
  return (
    <details
      open={isWide || isOpen}
      onToggle={(event) => {
        if (!isWide) setIsOpen(event.currentTarget.open)
      }}
      className="group min-w-0"
    >
      <summary
        className={cn(
          "flex cursor-pointer list-none items-center gap-1.5 rounded-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-10 xl:hidden [&::-webkit-details-marker]:hidden",
          isEmpty && "hidden"
        )}
      >
        <ChevronRightIcon className="size-4 group-open:rotate-90" />
        {text.titles.team}
        <span className="font-normal text-muted-foreground tabular-nums">
          {count}
        </span>
      </summary>
      {/* The summary is the visible title on a narrow screen. A chosen file keeps the fold open. */}
      <div
        className={cn(
          !isEmpty &&
            "max-xl:pt-2 max-xl:[&_h2]:sr-only max-xl:[&_header]:justify-end"
        )}
        onInput={() => setIsOpen(true)}
      >
        {children}
      </div>
    </details>
  )
}
