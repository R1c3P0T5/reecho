import { Button } from "@/components/ui/button"
import { DialogClose } from "@/components/ui/dialog"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

const focus = (button: HTMLButtonElement | null) => button?.focus()

type Props = {
  message: string
  /** The one that was not sent. */
  note?: string
}

/** Tells that a decision no longer applies, and shows its note for use elsewhere. */
export function DecisionConflict({ message, note }: Props) {
  const text = useText()
  return (
    <>
      <p role="alert" className="text-destructive">
        {message}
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
