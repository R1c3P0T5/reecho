import { PlusIcon } from "lucide-react"
import { useState } from "react"

import { type ApiTokenDetails, createApiToken, type Membership } from "@/api"
import { ApiTokenForm } from "@/components/api-token-form"
import { CreatedToken } from "@/components/created-token"
import { FormDialog } from "@/components/form-dialog"
import { Button } from "@/components/ui/button"
import { itemId, useItemToFocus } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = {
  teams: Membership[]
  onCreated: () => Promise<void>
}

export function NewApiToken({ teams, onCreated }: Props) {
  const text = useText()
  const [open, setOpen] = useState(false)
  const [token, setToken] = useState<string>()
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()

  async function create(teamId: string, details: ApiTokenDetails) {
    const created = await createApiToken(teamId, details)
    setItemToFocus(itemId("token", created.id))
    setToken(created.token)
    await onCreated()
  }

  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)}>
        <PlusIcon data-icon="inline-start" />
        {text.newApiToken}
      </Button>
      <FormDialog
        title={token ? text.tokenCreated.title : text.newApiToken}
        open={open}
        onOpenChange={setOpen}
        elementToFocus={takeItemToFocus}
        onClosed={() => setToken(undefined)}
        // The configuration has long lines.
        className={token && "sm:max-w-lg"}
      >
        {token ? (
          <CreatedToken token={token} />
        ) : (
          <ApiTokenForm teams={teams} onSubmit={create} />
        )}
      </FormDialog>
    </>
  )
}
