import { PrinterIcon } from "lucide-react"
import { useState } from "react"

import { headingActionStyles } from "@/components/download-writeups"
import { PendingButton } from "@/components/pending-button"
import { useText } from "@/i18n/language"
import { printWhenReady } from "@/print-when-ready"

/** The print dialog of a browser saves the collected writeups as a PDF. */
export function PrintWriteups({ shown }: { shown: HTMLElement }) {
  const text = useText().writeup.list
  const [isPreparing, setIsPreparing] = useState(false)

  async function print() {
    setIsPreparing(true)
    await printWhenReady(shown)
    setIsPreparing(false)
  }

  return (
    <PendingButton
      variant="secondary"
      size="default"
      icon={PrinterIcon}
      label={text.print}
      pendingLabel={text.preparingPrint}
      pending={isPreparing}
      onClick={print}
      className={headingActionStyles}
    />
  )
}
