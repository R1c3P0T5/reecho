import { useState } from "react"

import type { FullChallenge } from "@/api"
import { acceptsWork } from "@/claims"
import { ActionsMenu } from "@/components/actions-menu"
import { ClaimActions } from "@/components/claim-actions"
import { DeleteChallenge } from "@/components/delete-challenge"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"

export function ChallengeActions({ challenge }: { challenge: FullChallenge }) {
  const text = useText()
  const { isCaptain } = useViewer()
  const [deleting, setDeleting] = useState(false)

  if (!isCaptain && !acceptsWork(challenge)) return null
  return (
    <>
      <ActionsMenu itemName={challenge.name}>
        <ClaimActions challenge={challenge} />
        {isCaptain && (
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setDeleting(true)}
          >
            {text.delete}
          </DropdownMenuItem>
        )}
      </ActionsMenu>
      <DeleteChallenge
        challenge={challenge}
        open={deleting}
        onOpenChange={setDeleting}
      />
    </>
  )
}
