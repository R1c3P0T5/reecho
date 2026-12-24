import type { ReactNode } from "react"

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { DialogLock, useDialogLock } from "@/hooks/use-dialog-lock"

type Props = {
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Where the focus goes on closing. Without one it returns to where it was. */
  elementToFocus?: () => HTMLElement | null
  children: ReactNode
}

/** Stays open on a press outside, which would lose the input. */
export function TitledDialog({
  title,
  open,
  onOpenChange,
  elementToFocus,
  children,
}: Props) {
  const { lock, changeOpen } = useDialogLock(onOpenChange)
  return (
    <Dialog open={open} onOpenChange={changeOpen} disablePointerDismissal>
      <DialogContent
        showCloseButton={false}
        finalFocus={elementToFocus}
        className="max-h-dvh grid-cols-1 overflow-y-auto p-6"
      >
        <DialogTitle className="leading-6">{title}</DialogTitle>
        <DialogLock value={lock}>{children}</DialogLock>
      </DialogContent>
    </Dialog>
  )
}
