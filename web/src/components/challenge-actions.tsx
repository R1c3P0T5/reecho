import { Trash2Icon } from "lucide-react"
import { useState } from "react"

import type { FullChallenge } from "@/api"
import { ActionsMenu } from "@/components/actions-menu"
import { DeleteChallenge } from "@/components/delete-challenge"
import { EndWorkItems } from "@/components/end-work-items"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { useReleasableClaims } from "@/hooks/use-releasable-claims"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"

export function ChallengeActions({ challenge }: { challenge: FullChallenge }) {
  const text = useText()
  const { isCaptain } = useViewer()
  const [deleting, setDeleting] = useState(false)
  const canEndWork = useReleasableClaims(challenge).length > 0
  const canDelete = isCaptain && challenge.managed_by !== "platform"
  const hasActions = canDelete || canEndWork
  // An open dialog stays when a link happens meanwhile, to show why the server refuses.
  if (!hasActions && !deleting) return null
  return (
    <>
      {hasActions && (
        <ActionsMenu itemName={challenge.name}>
          <EndWorkItems challenge={challenge} />
          {canDelete && (
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setDeleting(true)}
            >
              <Trash2Icon />
              {text.delete}
            </DropdownMenuItem>
          )}
        </ActionsMenu>
      )}
      <DeleteChallenge
        challenge={challenge}
        open={deleting}
        onOpenChange={setDeleting}
      />
    </>
  )
}
