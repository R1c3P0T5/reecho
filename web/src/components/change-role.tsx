import { changeRole, isGone, type Member, type Role } from "@/api"
import { ConfirmDialog } from "@/components/confirm-dialog"
import {
  itemId,
  membersHeadingId,
  useItemToFocus,
} from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

export type RoleChange = {
  role: Role
  title: string
  consequence: string
  action: string
}

type Props = {
  member: Member
  teamId: number
  change: RoleChange
  open: boolean
  onOpenChange: (open: boolean) => void
  onChanged: () => Promise<void>
}

export function ChangeRole({
  member,
  teamId,
  change,
  open,
  onOpenChange,
  onChanged,
}: Props) {
  const text = useText()
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()

  async function confirm() {
    try {
      await changeRole(teamId, member.id, change.role)
    } catch (error) {
      if (isGone(error)) {
        setItemToFocus(membersHeadingId)
        await onChanged()
      }
      throw error
    }
    // Without the captain role, this dialog goes.
    setItemToFocus(itemId("member", member.id))
    await onChanged()
    onOpenChange(false)
  }

  return (
    <ConfirmDialog
      title={change.title}
      consequence={change.consequence}
      object={member.name}
      confirmLabel={change.action}
      pendingLabel={text.saving}
      open={open}
      onOpenChange={onOpenChange}
      onConfirm={confirm}
      elementToFocus={takeItemToFocus}
    />
  )
}
