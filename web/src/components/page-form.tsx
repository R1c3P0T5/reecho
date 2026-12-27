import { type ReactNode, useEffect, useRef } from "react"

import { DialogLock, useDialogLock } from "@/hooks/use-dialog-lock"
import { FormFrameContext } from "@/hooks/use-form-frame"
import { useLeaveCheck } from "@/hooks/use-leave-check"
import { nothingUnsaved, UnsavedInputContext } from "@/hooks/use-unsaved-input"

type Props = {
  onCancel: () => void
  children: ReactNode
}

/** Frames a form that is a step of a page. It asks before unsaved input is lost. */
export function PageForm({ onCancel, children }: Props) {
  const block = useRef<HTMLDivElement>(null)
  const hasUnsavedInput = useRef(nothingUnsaved)
  const { lock, changeOpen } = useDialogLock(onCancel)

  useLeaveCheck({
    subject: "input",
    isHeld: () => hasUnsavedInput.current(),
    holdsTab: true,
  })

  useEffect(() => {
    block.current?.querySelector<HTMLElement>("form input")?.focus()
  }, [])

  return (
    <div ref={block}>
      <DialogLock value={lock}>
        <UnsavedInputContext value={hasUnsavedInput}>
          <FormFrameContext
            value={{ cancel: () => changeOpen(false), isInPlace: true }}
          >
            {children}
          </FormFrameContext>
        </UnsavedInputContext>
      </DialogLock>
    </div>
  )
}
