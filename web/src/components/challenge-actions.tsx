import { PencilIcon, Trash2Icon } from "lucide-react"
import { useState } from "react"
import { useNavigate } from "react-router"

import type { FullChallenge } from "@/api"
import { ActionsMenu } from "@/components/actions-menu"
import { DeleteChallenge } from "@/components/delete-challenge"
import { EndWorkItems } from "@/components/end-work-items"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { useReleasableClaims } from "@/hooks/use-releasable-claims"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"
import { writeupPath } from "@/writeup-path"

export function ChallengeActions({ challenge }: { challenge: FullChallenge }) {
  const text = useText()
  const { isCaptain } = useViewer()
  const [deleting, setDeleting] = useState(false)
  const navigate = useNavigate()
  const canEndWork = useReleasableClaims(challenge).length > 0
  // Until then the page has no tab for one.
  const canStartWriteup = !challenge.writeup && challenge.state !== "solved"

  const canDelete = isCaptain && challenge.managed_by !== "ctfd"
  const hasActions = canDelete || canStartWriteup || canEndWork
  // An open dialog stays when a link happens meanwhile, to show why the server refuses.
  if (!hasActions && !deleting) return null
  return (
    <>
      {hasActions && (
        <ActionsMenu itemName={challenge.name}>
          <EndWorkItems challenge={challenge} />
          {canStartWriteup && (
            <DropdownMenuItem
              onClick={() =>
                navigate(writeupPath(challenge.id), {
                  state: { isWriting: true },
                })
              }
            >
              <PencilIcon />
              {text.writeup.writeNew}
            </DropdownMenuItem>
          )}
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
