import { PlusIcon } from "lucide-react"
import { useRef, useState } from "react"

import { isUser } from "@/actors"
import type { Challenge, Claim } from "@/api"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { InPlaceForm } from "@/components/in-place-form"
import { LinkedNote } from "@/components/linked-note"
import { Button } from "@/components/ui/button"
import { WorkResultForm } from "@/components/work-result-form"
import { type ElementToFocus, useClaimControl } from "@/hooks/use-claim-control"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"

type Props = {
  challenge: Challenge
  /** One that has ended. */
  claim: Claim
  onOpenChange?: (open: boolean) => void
  /** Where the focus goes, when the result then shows elsewhere. */
  elementToFocus?: ElementToFocus
}

/** Tells what came of some work. Where that is missing, the member who did it can add it once. */
export function WorkResult({
  challenge,
  claim,
  onOpenChange,
  elementToFocus,
}: Props) {
  const text = useText()
  const viewer = useViewer()
  const { report } = useClaimControl()
  const [open, setOpen] = useState(false)
  const result = useRef<HTMLParagraphElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  function changeOpen(next: boolean) {
    setOpen(next)
    onOpenChange?.(next)
  }

  if (!claim.result && !isUser(claim.actor, viewer.id)) return null
  return (
    <>
      {claim.result ? (
        <p
          ref={result}
          tabIndex={-1}
          className="wrap-anywhere text-foreground outline-none"
        >
          <LinkedNote>{claim.result}</LinkedNote>
        </p>
      ) : (
        !open && (
          <ChallengeFieldset>
            <Button
              ref={button}
              variant="ghost"
              size="sm"
              className="-ml-1.5 text-foreground"
              onClick={() => changeOpen(true)}
            >
              <PlusIcon data-icon="inline-start" />
              {text.addWorkResult}
            </Button>
          </ChallengeFieldset>
        )
      )}
      {open && (
        <InPlaceForm
          label={text.addWorkResult}
          onClose={() => changeOpen(false)}
          elementToFocus={() =>
            result.current ?? button.current ?? elementToFocus?.()
          }
          className="self-stretch"
        >
          <WorkResultForm
            onSubmit={async (written) => {
              await report(challenge, claim, written)
              changeOpen(false)
            }}
          />
        </InPlaceForm>
      )}
    </>
  )
}
