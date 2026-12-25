import { cn } from "cn"

import { CancelButton } from "@/components/cancel-button"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { SubmitButton } from "@/components/submit-button"
import { useFormFrame } from "@/hooks/use-form-frame"
import { useText } from "@/i18n/language"

type Props = { submitLabel: string; pendingLabel: string; pending: boolean }

export function FormActions({ submitLabel, pendingLabel, pending }: Props) {
  const text = useText()
  const { isInPlace } = useFormFrame()
  const cancel = <CancelButton label={text.cancel} disabled={pending} />
  const submit = (
    <ChallengeFieldset className="contents">
      <SubmitButton
        label={submitLabel}
        pendingLabel={pendingLabel}
        pending={pending}
      />
    </ChallengeFieldset>
  )
  return (
    <div className={cn("flex gap-2", !isInPlace && "justify-end")}>
      {isInPlace ? submit : cancel}
      {isInPlace ? cancel : submit}
    </div>
  )
}
