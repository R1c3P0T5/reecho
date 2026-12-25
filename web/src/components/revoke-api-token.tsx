import { useState } from "react"

import { type ApiToken, revokeApiToken } from "@/api"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import {
  apiTokensHeadingId,
  itemId,
  useFocusAfterDialogUnmount,
  useItemToFocus,
} from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = { token: ApiToken; onRevoked: () => Promise<void> }

export function RevokeApiToken({ token, onRevoked }: Props) {
  const text = useText()
  const [open, setOpen] = useState(false)
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()
  useFocusAfterDialogUnmount(
    open,
    itemId("token", token.id),
    apiTokensHeadingId
  )

  async function confirm() {
    await revokeApiToken(token.id)
    // This dialog goes together with the token.
    setItemToFocus(apiTokensHeadingId)
    await onRevoked()
  }

  return (
    <>
      <Button
        variant="ghost"
        aria-label={text.labelled(text.revoke) + visibleText(token.name)}
        onClick={() => setOpen(true)}
      >
        {text.revoke}
      </Button>
      <ConfirmDialog
        {...text.revokeApiToken}
        object={token.name}
        confirmLabel={text.revoke}
        pendingLabel={text.revoking}
        open={open}
        onOpenChange={setOpen}
        onConfirm={confirm}
        elementToFocus={takeItemToFocus}
      />
    </>
  )
}
