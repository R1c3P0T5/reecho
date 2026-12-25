import { cn } from "cn"
import { type ReactNode, useRef } from "react"

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { DialogLock, useDialogLock } from "@/hooks/use-dialog-lock"
import { FindingNumbers, noFindings } from "@/hooks/use-finding-numbers"
import { FormFrameContext } from "@/hooks/use-form-frame"

type Props = {
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Where the focus goes on closing. Without one it returns to where it was. */
  elementToFocus?: () => HTMLElement | null
  /** The content is gone by now. */
  onClosed?: () => void
  className?: string
  children: ReactNode
}

/** Stays open on a press outside, which would lose the input. */
export function TitledDialog({
  title,
  open,
  onOpenChange,
  elementToFocus,
  onClosed,
  className,
  children,
}: Props) {
  const popup = useRef<HTMLDivElement>(null)
  const { lock, changeOpen } = useDialogLock(onOpenChange)
  return (
    <Dialog
      open={open}
      onOpenChange={changeOpen}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) onClosed?.()
      }}
      disablePointerDismissal
    >
      <DialogContent
        ref={popup}
        showCloseButton={false}
        initialFocus={() => firstField(popup.current) ?? popup.current}
        finalFocus={elementToFocus}
        className={cn("max-h-dvh grid-cols-1 overflow-y-auto p-6", className)}
      >
        <DialogTitle className="leading-6">{title}</DialogTitle>
        {/* A link would lead to a finding behind the dialog. */}
        <FindingNumbers value={noFindings}>
          <DialogLock value={lock}>
            <FormFrameContext
              value={{ cancel: () => changeOpen(false), isInPlace: false }}
            >
              {children}
            </FormFrameContext>
          </DialogLock>
        </FindingNumbers>
      </DialogContent>
    </Dialog>
  )
}

/** A text above the form takes the focus too, as the keyboard scrolls it. */
const firstField = (popup: HTMLElement | null) =>
  popup?.querySelector<HTMLElement>("form :is(input, textarea, button)") ?? null
