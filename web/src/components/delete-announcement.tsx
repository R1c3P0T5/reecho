import { headlineOf } from "@/announcements"
import type { Announcement } from "@/api"
import { ConfirmDialog } from "@/components/confirm-dialog"
import {
  announcementsHeadingId,
  itemId,
  useFocusAfterDialogUnmount,
  useItemToFocus,
} from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = {
  announcement: Announcement
  open: boolean
  onClose: () => void
  onDelete: () => Promise<void>
}

export function DeleteAnnouncement({
  announcement,
  open,
  onClose,
  onDelete,
}: Props) {
  const text = useText()
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()
  useFocusAfterDialogUnmount(
    open,
    itemId("announcement", announcement.id),
    announcementsHeadingId
  )

  async function confirm() {
    // This dialog goes together with the announcement.
    setItemToFocus(announcementsHeadingId)
    await onDelete()
  }

  return (
    <ConfirmDialog
      {...text.announcements.deletion}
      object={headlineOf(announcement)}
      confirmLabel={text.delete}
      pendingLabel={text.deleting}
      open={open}
      onOpenChange={onClose}
      onConfirm={confirm}
      elementToFocus={takeItemToFocus}
    />
  )
}
