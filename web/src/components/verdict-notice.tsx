import { Undo2Icon } from "lucide-react"
import { useId } from "react"

import { Notice } from "@/components/notice"
import { PendingButton } from "@/components/pending-button"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"

type Props = {
  message: string
  /** Tells a failure elsewhere, because this notice goes away once the verdict stands. */
  onUndo: () => Promise<void>
  onDismiss: () => void
  elementToFocus: () => HTMLElement | null
}

/** Lets the user take back what they just decided. */
export function VerdictNotice({
  message,
  onUndo,
  onDismiss,
  elementToFocus,
}: Props) {
  const text = useText()
  const messageId = useId()
  const { submit, pending } = useSubmit<void>(onUndo)
  return (
    <Notice onDismiss={onDismiss} elementToFocus={elementToFocus}>
      <div className="flex items-center justify-between gap-3">
        <p id={messageId}>{message}</p>
        <PendingButton
          aria-describedby={messageId}
          variant="outline"
          size="sm"
          className="shrink-0 border-input"
          icon={Undo2Icon}
          label={text.undo}
          pendingLabel={text.undoing}
          pending={pending}
          onClick={() => submit()}
        />
      </div>
    </Notice>
  )
}
