import type { ReactNode } from "react"

import { FailureMessage } from "@/components/failure-message"
import { SubmitButton } from "@/components/submit-button"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { UntrustedText } from "@/components/untrusted-text"
import { DialogLock, useDialogLock } from "@/hooks/use-dialog-lock"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"
import { isComposing } from "@/shortcut"

type Props = {
  title: string
  /** Names the object that the action changes. */
  object: string
  consequence: string
  confirmLabel: string
  /** What the user has to do before the action, under the consequence. */
  children?: ReactNode
  confirmDisabled?: boolean
  pendingLabel: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => Promise<void>
  /** Where the focus goes on closing. Without one it returns to where it was. */
  elementToFocus?: () => HTMLElement | null
}

export function ConfirmDialog({ open, onOpenChange, ...question }: Props) {
  const { lock, changeOpen } = useDialogLock(onOpenChange)
  return (
    <AlertDialog open={open} onOpenChange={changeOpen}>
      <AlertDialogContent
        finalFocus={question.elementToFocus}
        className="border border-input p-6 text-sm shadow-xl"
      >
        <DialogLock value={lock}>
          <Question {...question} />
        </DialogLock>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** Forgets its failure when the dialog closes. */
function Question({
  title,
  object,
  consequence,
  confirmLabel,
  pendingLabel,
  onConfirm,
  children,
  confirmDisabled,
}: Omit<Props, "open" | "onOpenChange">) {
  const text = useText()
  const { submit, failure, pending } = useSubmit<void>(onConfirm)
  // Enter in a field of the question confirms, except while it ends a composition.
  return (
    <form
      className="contents"
      onSubmit={(event) => {
        event.preventDefault()
        // Events bubble through the portal to a form around the dialog.
        event.stopPropagation()
        if (!confirmDisabled) submit()
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && isComposing(event)) event.preventDefault()
      }}
    >
      <div className="flex flex-col gap-2">
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription
          render={<div />}
          className="flex flex-col gap-2 text-pretty"
        >
          <p className="wrap-anywhere font-medium text-foreground">
            <UntrustedText>{object}</UntrustedText>
          </p>
          <p>{consequence}</p>
        </AlertDialogDescription>
      </div>
      {children}
      {failure && !pending && <FailureMessage failure={failure} />}
      <div className="flex justify-end gap-2">
        <AlertDialogCancel
          size="lg"
          className="border-input"
          disabled={pending}
        >
          {text.cancel}
        </AlertDialogCancel>
        <SubmitButton
          label={confirmLabel}
          pendingLabel={pendingLabel}
          pending={pending}
          disabled={confirmDisabled}
        />
      </div>
    </form>
  )
}
