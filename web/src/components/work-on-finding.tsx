import { PlayIcon } from "lucide-react"

import { isUser } from "@/actors"
import type { Finding } from "@/api"
import { activeClaims } from "@/claims"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { findingOrHeading } from "@/findings"
import { useClaimControl } from "@/hooks/use-claim-control"
import { useFindingControl } from "@/hooks/use-finding-control"
import { useNow } from "@/hooks/use-now"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"

/** Absent while the viewer works on the finding already. */
export function WorkOnFinding({ finding: { number } }: { finding: Finding }) {
  const text = useText()
  const viewer = useViewer()
  const { challenge } = useFindingControl()
  const { start } = useClaimControl()
  const isWorkingOnIt = activeClaims(challenge.claims, useNow()).some(
    ({ actor, finding }) => isUser(actor, viewer.id) && finding === number
  )
  const isFinished =
    challenge.state === "solved" || challenge.state === "closed"

  if (isWorkingOnIt || isFinished) return null
  return (
    <DropdownMenuItem
      onClick={() =>
        start(challenge, {
          finding: number,
          elementToFocus: () => findingOrHeading(number),
        })
      }
    >
      <PlayIcon />
      {text.startWork}
    </DropdownMenuItem>
  )
}
