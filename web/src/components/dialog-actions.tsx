import { SubmitButton } from "@/components/submit-button"
import { Button } from "@/components/ui/button"
import { DialogClose } from "@/components/ui/dialog"
import { useText } from "@/i18n/language"

type Props = { submitLabel: string; pendingLabel: string; pending: boolean }

export function DialogActions({ submitLabel, pendingLabel, pending }: Props) {
  const text = useText()
  return (
    <div className="flex justify-end gap-2">
      <DialogClose
        disabled={pending}
        render={<Button variant="outline" className="border-input" size="lg" />}
      >
        {text.cancel}
      </DialogClose>
      <SubmitButton
        label={submitLabel}
        pendingLabel={pendingLabel}
        pending={pending}
      />
    </div>
  )
}
