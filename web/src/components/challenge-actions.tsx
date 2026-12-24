import { useState } from "react"

import type { FullChallenge } from "@/api"
import { ActionsMenu } from "@/components/actions-menu"
import { DeleteChallenge } from "@/components/delete-challenge"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"

export function ChallengeActions({ challenge }: { challenge: FullChallenge }) {
  const text = useText()
  const { isCaptain } = useViewer()
  const [deleting, setDeleting] = useState(false)

  if (!isCaptain) return null
  return (
    <>
      <ActionsMenu itemName={challenge.name}>
        <DropdownMenuItem
          variant="destructive"
          onClick={() => setDeleting(true)}
        >
          {text.delete}
        </DropdownMenuItem>
      </ActionsMenu>
      <DeleteChallenge
        challenge={challenge}
        open={deleting}
        onOpenChange={setDeleting}
      />
    </>
  )
}
