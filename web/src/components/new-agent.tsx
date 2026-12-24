import { PlusIcon } from "lucide-react"
import { useState } from "react"

import { type AgentDetails, createAgent, type Membership } from "@/api"
import { AgentForm } from "@/components/agent-form"
import { AgentToken } from "@/components/agent-token"
import { FormDialog } from "@/components/form-dialog"
import { Button } from "@/components/ui/button"
import { itemId, useItemToFocus } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = {
  teams: Membership[]
  onCreated: () => Promise<void>
}

export function NewAgent({ teams, onCreated }: Props) {
  const text = useText()
  const [open, setOpen] = useState(false)
  const [token, setToken] = useState<string>()
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()

  async function create(teamId: string, details: AgentDetails) {
    const agent = await createAgent(teamId, details)
    setItemToFocus(itemId("agent", agent.id))
    setToken(agent.token)
    await onCreated()
  }

  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)}>
        <PlusIcon data-icon="inline-start" />
        {text.newAgent}
      </Button>
      <FormDialog
        title={token ? text.agentCreated.title : text.newAgent}
        open={open}
        onOpenChange={setOpen}
        elementToFocus={takeItemToFocus}
        onClosed={() => setToken(undefined)}
        // The configuration has long lines.
        className={token && "sm:max-w-lg"}
      >
        {token ? (
          <AgentToken token={token} />
        ) : (
          <AgentForm teams={teams} onSubmit={create} />
        )}
      </FormDialog>
    </>
  )
}
