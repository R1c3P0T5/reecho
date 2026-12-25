import { useState } from "react"

import { createResetLink, type UserSummary } from "@/api"
import { PasswordConfirmForm } from "@/components/password-confirm-form"
import { ResetLink } from "@/components/reset-link"
import { TitledDialog } from "@/components/titled-dialog"
import { useText } from "@/i18n/language"

type Props = {
  user: UserSummary
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ResetLinkDialog({ user, open, onOpenChange }: Props) {
  const text = useText().users.resetLink
  const [token, setToken] = useState<string>()
  return (
    <TitledDialog
      title={token ? text.createdTitle : text.title}
      open={open}
      onOpenChange={onOpenChange}
      onClosed={() => setToken(undefined)}
    >
      {token ? (
        <ResetLink token={token} />
      ) : (
        <PasswordConfirmForm
          object={user.name}
          consequence={text.consequence}
          confirmLabel={text.confirm}
          pendingLabel={text.pending}
          onConfirm={async (password) =>
            setToken((await createResetLink(user.id, password)).token)
          }
        />
      )}
    </TitledDialog>
  )
}
