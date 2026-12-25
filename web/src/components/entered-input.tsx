import { TitledDialog } from "@/components/titled-dialog"
import { Button } from "@/components/ui/button"
import { DialogClose } from "@/components/ui/dialog"
import type { EnteredInput as Input } from "@/hooks/use-late-failure"
import { useText } from "@/i18n/language"

type Props = {
  input: Input
  open: boolean
  onClose: () => void
  elementToFocus: () => HTMLElement | null
}

/** Shows what the user entered, whose form can be gone. */
export function EnteredInput({ input, open, onClose, elementToFocus }: Props) {
  const text = useText()
  return (
    <TitledDialog
      title={text.enteredInput}
      open={open}
      onOpenChange={onClose}
      elementToFocus={elementToFocus}
      className="sm:max-w-2xl"
    >
      <dl className="flex flex-col gap-4">
        {input(text).map(({ label, value }) => (
          <div key={label}>
            <dt className="font-medium">{label}</dt>
            {/* The own text stays as it is, for copying. */}
            <dd className="wrap-anywhere whitespace-pre-wrap">{value}</dd>
          </div>
        ))}
      </dl>
      <DialogClose
        render={
          <Button
            variant="outline"
            size="lg"
            className="justify-self-end border-input"
          />
        }
      >
        {text.close}
      </DialogClose>
    </TitledDialog>
  )
}
