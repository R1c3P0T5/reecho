import { Trash2Icon } from "lucide-react"
import { useState } from "react"

import { isGone, purgeAttachment } from "@/api"
import { ActionsMenu } from "@/components/actions-menu"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import {
  itemId,
  teamFilesHeadingId,
  useFocusAfterDialogUnmount,
} from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = {
  id: string
  name: string
  onPurged: () => Promise<void>
  /** The file was no longer a deleted one. */
  onGone: () => Promise<void>
}

/** Deletes a deleted file permanently, after a confirmation. */
export function PurgeFileMenu({ id, name, onPurged, onGone }: Props) {
  const text = useText().attachments.deletedFiles
  const [open, setOpen] = useState(false)
  const menuId = `purge-${itemId("file", id)}`
  // The dialog goes together with the row. A restore elsewhere leaves a row of the file, and a removal none.
  useFocusAfterDialogUnmount(
    open,
    menuId,
    itemId("file", id),
    teamFilesHeadingId
  )

  async function confirm() {
    try {
      await purgeAttachment(id)
      await onPurged()
    } catch (error) {
      if (!isGone(error)) throw error
      await onGone()
    }
    setOpen(false)
  }

  return (
    <>
      <ActionsMenu id={menuId} itemName={name} size="icon-sm">
        <DropdownMenuItem variant="destructive" onClick={() => setOpen(true)}>
          <Trash2Icon />
          {text.purge}
        </DropdownMenuItem>
      </ActionsMenu>
      <ConfirmDialog
        title={text.purgeTitle}
        object={name}
        consequence={text.purgeConsequence}
        confirmLabel={text.purge}
        pendingLabel={text.purging}
        open={open}
        onOpenChange={setOpen}
        onConfirm={confirm}
      />
    </>
  )
}
