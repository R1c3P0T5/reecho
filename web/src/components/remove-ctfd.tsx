import { Trash2Icon } from "lucide-react"
import { useState } from "react"

import { deleteCTFdSource } from "@/api"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import {
  connectionHeadingId,
  ctfdStateId,
  useFocusAfterDialogUnmount,
  useItemToFocus,
} from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = {
  competitionId: string
  url: string
  onRemoved: () => Promise<void>
}

export function RemoveCTFd({ competitionId, url, onRemoved }: Props) {
  const { title, consequence, action, pending } = useText().ctfd.remove
  const [open, setOpen] = useState(false)
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()
  useFocusAfterDialogUnmount(open, connectionHeadingId, ctfdStateId)

  async function remove() {
    await deleteCTFdSource(competitionId)
    // This dialog goes together with the connection.
    setItemToFocus(ctfdStateId)
    await onRemoved()
  }

  return (
    <>
      <Button
        variant="outline"
        className="border-input max-md:min-h-10"
        onClick={() => setOpen(true)}
      >
        <Trash2Icon data-icon="inline-start" />
        {action}
      </Button>
      <ConfirmDialog
        title={title}
        object={url}
        consequence={consequence}
        confirmLabel={action}
        pendingLabel={pending}
        open={open}
        onOpenChange={setOpen}
        onConfirm={remove}
        elementToFocus={takeItemToFocus}
      />
    </>
  )
}
