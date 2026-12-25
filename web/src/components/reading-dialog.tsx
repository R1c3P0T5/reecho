import type { ReactNode } from "react"

import { TitledDialog } from "@/components/titled-dialog"
import { Button } from "@/components/ui/button"
import { DialogClose } from "@/components/ui/dialog"
import { useText } from "@/i18n/language"

type Props = {
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
  elementToFocus?: () => HTMLElement | null
  children: ReactNode
}

/** Shows something to read, with nothing to enter. */
export function ReadingDialog({ children, ...dialog }: Props) {
  const text = useText()
  return (
    <TitledDialog {...dialog} className="sm:max-w-2xl">
      {children}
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
