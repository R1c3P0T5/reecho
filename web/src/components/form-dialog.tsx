import { type ComponentProps, useRef, useState } from "react"

import { DiscardQuestion } from "@/components/discard-question"
import { TitledDialog } from "@/components/titled-dialog"
import { useLeaveCheck } from "@/hooks/use-leave-check"
import { nothingUnsaved, UnsavedInputContext } from "@/hooks/use-unsaved-input"

/** A dialog that asks before unsaved input is lost. Its form calls useUnsavedInput(). */
export function FormDialog({
  open,
  onOpenChange,
  children,
  ...dialog
}: ComponentProps<typeof TitledDialog>) {
  const hasUnsavedInput = useRef(nothingUnsaved)
  const [isClosing, setIsClosing] = useState(false)
  useLeaveCheck({
    subject: "input",
    isHeld: () => hasUnsavedInput.current(),
    holdsTab: true,
  })

  function changeOpen(open: boolean) {
    if (!open && hasUnsavedInput.current()) setIsClosing(true)
    else onOpenChange(open)
  }

  return (
    <TitledDialog {...dialog} open={open} onOpenChange={changeOpen}>
      <UnsavedInputContext value={hasUnsavedInput}>
        {children}
      </UnsavedInputContext>
      <DiscardQuestion
        open={isClosing}
        onKeep={() => setIsClosing(false)}
        onDiscard={() => {
          setIsClosing(false)
          onOpenChange(false)
        }}
      />
    </TitledDialog>
  )
}
