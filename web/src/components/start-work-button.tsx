import { PlayIcon } from "lucide-react"
import { useState } from "react"

import { isUser } from "@/actors"
import type { Challenge } from "@/api"
import { acceptsWork, activeClaims } from "@/claims"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cardMenuButton } from "@/hooks/use-card-focus"
import { useClaimControl } from "@/hooks/use-claim-control"
import { useNow } from "@/hooks/use-now"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

/** Stands on a card. Absent while the viewer works on the challenge. */
export function StartWorkButton({ challenge }: { challenge: Challenge }) {
  const text = useText()
  const viewer = useViewer()
  const { start } = useClaimControl()
  const [isStarting, setIsStarting] = useState(false)
  const isWorking = activeClaims(challenge.claims, useNow()).some(({ actor }) =>
    isUser(actor, viewer.id)
  )

  if (isWorking || !acceptsWork(challenge)) return null
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            data-start-work
            aria-label={
              text.labelled(text.startWork) + visibleText(challenge.name)
            }
            className="focus-visible:text-foreground"
            disabled={isStarting}
            focusableWhenDisabled
            onClick={async () => {
              setIsStarting(true)
              // Starting the work can move the card, which gets a new button there.
              await start(challenge, {
                elementToFocus: () => cardMenuButton(challenge.id),
              })
              setIsStarting(false)
            }}
          />
        }
      >
        {isStarting ? <Spinner aria-hidden="true" /> : <PlayIcon />}
      </TooltipTrigger>
      <TooltipContent>{text.startWork}</TooltipContent>
    </Tooltip>
  )
}
