import { useBlocker } from "react-router"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = {
  /** Whether the user is closing the form. */
  isClosing: boolean
  hasUnsavedInput: () => boolean
  onKeep: () => void
  onDiscard: () => void
}

/** Asks before the user closes a form with unsaved input or leaves its page. */
export function DiscardQuestion({
  isClosing,
  hasUnsavedInput,
  onKeep,
  onDiscard,
}: Props) {
  const text = useText().discardInput
  const blocker = useBlocker(hasUnsavedInput)
  const isLeaving = blocker.state === "blocked"

  function keep() {
    blocker.reset?.()
    onKeep()
  }

  return (
    <AlertDialog
      open={isClosing || isLeaving}
      onOpenChange={(open) => !open && keep()}
    >
      <AlertDialogContent className="p-6 text-sm">
        <div className="flex flex-col gap-2">
          <AlertDialogTitle>{text.title}</AlertDialogTitle>
          <AlertDialogDescription className="text-pretty">
            {text.consequence}
          </AlertDialogDescription>
        </div>
        <div className="flex justify-end gap-2">
          <AlertDialogCancel size="lg" className="border-input">
            {text.keepEditing}
          </AlertDialogCancel>
          <Button
            size="lg"
            onClick={isLeaving ? () => blocker.proceed() : onDiscard}
          >
            {text.discard}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}
