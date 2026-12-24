import { type Member, removeMember } from "@/api"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { membersHeadingId, useItemToFocus } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = {
  member: Member
  teamId: number
  open: boolean
  onOpenChange: (open: boolean) => void
  onRemoved: () => Promise<void>
}

export function RemoveMember({
  member,
  teamId,
  open,
  onOpenChange,
  onRemoved,
}: Props) {
  const { title, consequence, action, pending } = useText().removeMember
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()

  async function confirm() {
    await removeMember(teamId, member.id)
    // This dialog goes together with the member.
    setItemToFocus(membersHeadingId)
    await onRemoved()
  }

  return (
    <ConfirmDialog
      title={title}
      consequence={consequence}
      object={member.name}
      confirmLabel={action}
      pendingLabel={pending}
      open={open}
      onOpenChange={onOpenChange}
      onConfirm={confirm}
      elementToFocus={takeItemToFocus}
    />
  )
}
