import type { FindingStatus } from "@/api"
import { Button } from "@/components/ui/button"
import { DialogClose } from "@/components/ui/dialog"
import { UntrustedText } from "@/components/untrusted-text"
import { useDraft } from "@/hooks/use-draft"
import { useText } from "@/i18n/language"

const focus = (button: HTMLButtonElement | null) => button?.focus()

type Props = {
  /** What the finding has become meanwhile. */
  status: FindingStatus
  /** Names the decision, whose note was not sent. */
  subject: string
}

/** Tells that a decision no longer applies, and shows its note for use elsewhere. */
export function VerdictConflict({ status, subject }: Props) {
  const text = useText()
  const { note } = useDraft<{ note: string }>(subject).initial
  return (
    <>
      <p role="alert" className="text-destructive">
        {text.verdictConflict(text.findingStatuses[status])}
      </p>
      {note && (
        <div>
          <p className="font-medium">{text.unsentNote}</p>
          <p className="wrap-anywhere whitespace-pre-wrap">
            <UntrustedText>{note}</UntrustedText>
          </p>
        </div>
      )}
      <DialogClose
        render={
          <Button
            ref={focus}
            variant="outline"
            size="lg"
            className="justify-self-end border-input"
          />
        }
      >
        {text.close}
      </DialogClose>
    </>
  )
}
