import { useState } from "react"

import { type Agent, revokeAgent } from "@/api"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import {
  agentsHeadingId,
  itemId,
  useFocusAfterDialogUnmount,
  useItemToFocus,
} from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = { agent: Agent; onRevoked: () => Promise<void> }

export function RevokeAgent({ agent, onRevoked }: Props) {
  const text = useText()
  const [open, setOpen] = useState(false)
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()
  useFocusAfterDialogUnmount(open, itemId("agent", agent.id), agentsHeadingId)

  async function confirm() {
    await revokeAgent(agent.id)
    // This dialog goes together with the agent.
    setItemToFocus(agentsHeadingId)
    await onRevoked()
  }

  return (
    <>
      <Button
        variant="ghost"
        aria-label={text.labelled(text.revoke) + visibleText(agent.name)}
        onClick={() => setOpen(true)}
      >
        {text.revoke}
      </Button>
      <ConfirmDialog
        {...text.revokeAgent}
        object={agent.name}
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
