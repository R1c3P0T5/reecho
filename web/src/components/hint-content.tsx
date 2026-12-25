import { cn } from "cn"
import { ChevronDownIcon } from "lucide-react"
import { useId, useRef, useState } from "react"

import type { FullChallenge } from "@/api"
import { OrganizerText } from "@/components/organizer-text"
import { Button } from "@/components/ui/button"
import { useOverflow } from "@/hooks/use-overflow"
import { useText } from "@/i18n/language"

type Props = {
  challenge: FullChallenge
  /** Tells this hint from the others. */
  name: string
  children: string
}

/** The text of an unlocked hint, folded when it is long. */
export function HintContent({ challenge, name, children }: Props) {
  const text = useText()
  const contentId = useId()
  const area = useRef<HTMLDivElement>(null)
  const overflows = useOverflow(area, "height")
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: it follows the focus of its links */}
      <div
        ref={area}
        id={contentId}
        // A link that is cut off must not take the focus out of sight.
        onFocus={() => overflows && setIsOpen(true)}
        className={cn("min-w-0", !isOpen && "max-h-30 overflow-hidden")}
      >
        <OrganizerText challenge={challenge} name={name} headingsBelow={3}>
          {children}
        </OrganizerText>
      </div>
      {(isOpen || overflows) && (
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={isOpen}
          aria-controls={contentId}
          className="-ml-2.5 self-start text-muted-foreground aria-expanded:bg-transparent max-md:min-h-10"
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? text.dashboard.showLess : text.challengeHints.showWhole}
          <ChevronDownIcon
            data-icon="inline-end"
            className="in-aria-expanded:rotate-180"
          />
        </Button>
      )}
    </>
  )
}
