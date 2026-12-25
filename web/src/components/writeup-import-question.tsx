import { useRef } from "react"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { UntrustedText } from "@/components/untrusted-text"
import type { ImportChoice } from "@/hooks/use-writeup-import"
import { useText } from "@/i18n/language"

type Props = {
  /** Unset while nothing is asked. */
  question?: { name: string }
  onChoose: (choice: ImportChoice | undefined) => void
  elementToFocus: () => HTMLElement | null
}

/** Asks what becomes of the text that a writeup has when a Markdown file is dropped on it. */
export function WriteupImportQuestion({
  question,
  onChoose,
  elementToFocus,
}: Props) {
  const text = useText()
  const words = text.writeup.import
  const chosen = useRef<ImportChoice>(undefined)
  // The content stays while the dialog fades out.
  const last = useRef(question)
  if (question) last.current = question
  const asked = last.current

  function close(choice?: ImportChoice) {
    chosen.current = choice
    onChoose(choice)
  }

  return (
    <AlertDialog
      open={question !== undefined}
      onOpenChange={(open) => !open && close()}
    >
      <AlertDialogContent
        finalFocus={elementToFocus}
        className="border border-input p-6 text-sm shadow-xl"
      >
        <div className="flex flex-col gap-2">
          <AlertDialogTitle>{words.hasText}</AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere font-medium text-foreground">
            <UntrustedText>{asked?.name ?? ""}</UntrustedText>
          </AlertDialogDescription>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <AlertDialogCancel size="lg" className="border-input">
            {text.cancel}
          </AlertDialogCancel>
          <Button
            size="lg"
            variant="outline"
            className="border-input"
            onClick={() => close("replace")}
          >
            {words.replace}
          </Button>
          <Button size="lg" onClick={() => close("append")}>
            {words.append}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}
