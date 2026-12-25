import {
  PasswordConfirmForm,
  type PasswordQuestion,
} from "@/components/password-confirm-form"
import { TitledDialog } from "@/components/titled-dialog"

type Props = PasswordQuestion & {
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onClosed: () => void
}

export function PasswordConfirmDialog({
  title,
  open,
  onOpenChange,
  onClosed,
  ...question
}: Props) {
  return (
    <TitledDialog
      title={title}
      open={open}
      onOpenChange={onOpenChange}
      onClosed={onClosed}
    >
      <PasswordConfirmForm {...question} />
    </TitledDialog>
  )
}
