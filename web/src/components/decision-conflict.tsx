import { CancelButton } from "@/components/cancel-button"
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
      <CancelButton ref={focus} label={text.close} className="self-end" />
    </>
  )
}
