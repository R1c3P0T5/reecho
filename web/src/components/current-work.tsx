import { useRef } from "react"

import { isUser } from "@/actors"
import type { Challenge } from "@/api"
import { acceptsWork, activeClaims } from "@/claims"
import { TitledSection } from "@/components/titled-section"
import { Button } from "@/components/ui/button"
import { WorkingMembers } from "@/components/working-members"
import { useClaimControl } from "@/hooks/use-claim-control"
import { useNow } from "@/hooks/use-now"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"

/** Who works on a challenge now, and a way for the viewer to join them. */
export function CurrentWork({ challenge }: { challenge: Challenge }) {
  const text = useText()
  const viewer = useViewer()
  const { openClaimDialog } = useClaimControl()
  const ownItem = useRef<HTMLDivElement>(null)
  const claims = activeClaims(challenge.claims, useNow())
  const isWorking = claims.some(({ actor }) => isUser(actor, viewer.id))

  if (!acceptsWork(challenge)) return null
  return (
    <TitledSection
      title={text.workingNow}
      action={
        !isWorking && (
          <Button
            variant="outline"
            size="sm"
            className="border-input"
            // Once the work has started, the button is gone.
            onClick={() =>
              openClaimDialog(challenge, {
                elementToFocus: () => ownItem.current,
              })
            }
          >
            {text.startWork}
          </Button>
        )
      }
    >
      {claims.length > 0 ? (
        <WorkingMembers claims={claims} ownItem={ownItem} />
      ) : (
        <p className="pt-2 text-muted-foreground">{text.unclaimed}</p>
      )}
    </TitledSection>
  )
}
