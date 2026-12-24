import { isUser } from "@/actors"
import type { Finding } from "@/api"
import { activeClaims } from "@/claims"
import { Button } from "@/components/ui/button"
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
  const { openClaimDialog } = useClaimControl()
  const isWorkingOnIt = activeClaims(challenge.claims, useNow()).some(
    ({ actor, finding }) => isUser(actor, viewer.id) && finding === number
  )
  const isFinished =
    challenge.state === "solved" || challenge.state === "closed"

  if (isWorkingOnIt || isFinished) return null
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() =>
        openClaimDialog(challenge, {
          finding: number,
          elementToFocus: () => findingOrHeading(number),
        })
      }
    >
      {text.startWork}
    </Button>
  )
}
