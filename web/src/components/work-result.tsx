import { useRef, useState } from "react"

import { isUser } from "@/actors"
import type { Challenge, Claim } from "@/api"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { FormDialog } from "@/components/form-dialog"
import { LinkedNote } from "@/components/linked-note"
import { Button } from "@/components/ui/button"
import { UntrustedText } from "@/components/untrusted-text"
import { WorkResultForm } from "@/components/work-result-form"
import { useClaimControl } from "@/hooks/use-claim-control"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"

type Props = {
  challenge: Challenge
  /** One that has ended. */
  claim: Claim
}

/** Tells what came of some work. Where that is missing, the member who did it can add it once. */
export function WorkResult({ challenge, claim }: Props) {
  const text = useText()
  const viewer = useViewer()
  const { report } = useClaimControl()
  const [open, setOpen] = useState(false)
  const result = useRef<HTMLParagraphElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  if (!claim.result && !isUser(claim.actor, viewer.id)) return null
  return (
    <>
      {claim.result ? (
        <p ref={result} tabIndex={-1} className="text-foreground outline-none">
          <LinkedNote>{claim.result}</LinkedNote>
        </p>
      ) : (
        <ChallengeFieldset>
          <Button
            ref={button}
            variant="ghost"
            size="sm"
            className="-ml-2.5 text-foreground"
            onClick={() => setOpen(true)}
          >
            {text.addWorkResult}
          </Button>
        </ChallengeFieldset>
      )}
      <FormDialog
        title={text.addWorkResult}
        open={open}
        onOpenChange={setOpen}
        elementToFocus={() => result.current ?? button.current}
      >
        {claim.note && (
          <p className="wrap-anywhere font-medium">
            <UntrustedText>{claim.note}</UntrustedText>
          </p>
        )}
        <WorkResultForm
          onSubmit={async (written) => {
            await report(challenge, claim, written)
            setOpen(false)
          }}
        />
      </FormDialog>
    </>
  )
}
