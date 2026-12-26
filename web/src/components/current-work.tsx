import { CircleStopIcon, PlayIcon } from "lucide-react"
import { useContext, useRef, useState } from "react"

import { isUser } from "@/actors"
import type { Challenge } from "@/api"
import { acceptsWork, activeClaims, latestResult } from "@/claims"
import { DeletedChallenge } from "@/components/challenge-fieldset"
import { LatestResult } from "@/components/latest-result"
import { PendingButton } from "@/components/pending-button"
import { TitledSection } from "@/components/titled-section"
import { Button } from "@/components/ui/button"
import { WorkNote } from "@/components/work-note"
import { WorkResult } from "@/components/work-result"
import { WorkingMembers } from "@/components/working-members"
import { useClaimControl } from "@/hooks/use-claim-control"
import { useNow } from "@/hooks/use-now"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"

/** Who works on a challenge now, and what the viewer can do about their part. */
export function CurrentWork({ challenge }: { challenge: Challenge }) {
  const text = useText()
  const viewer = useViewer()
  const { start, renew, release } = useClaimControl()
  const ownItem = useRef<HTMLDivElement>(null)
  const startButton = useRef<HTMLButtonElement>(null)
  const noteButton = useRef<HTMLButtonElement>(null)
  const [isStarting, setIsStarting] = useState(false)
  const [isEnding, setIsEnding] = useState(false)
  const [isNoting, setIsNoting] = useState(false)
  const [endedId, setEndedId] = useState<string>()
  const [isReporting, setIsReporting] = useState(false)
  /** Stays in place after other work has started, for what is typed into it. */
  const [reportedId, setReportedId] = useState<string>()
  const claims = activeClaims(challenge.claims, useNow())
  const own = claims.find(({ actor }) => isUser(actor, viewer.id))
  const ended = challenge.claims.find(
    ({ id, ended_at }) => id === endedId && ended_at
  )
  const canStart = !own && acceptsWork(challenge)
  const latestText = useRef<HTMLParagraphElement>(null)
  const latest = acceptsWork(challenge)
    ? latestResult(challenge.claims)
    : undefined
  // Once it has a result, it can stand as the latest one instead.
  const showsEnded =
    ended &&
    (!own || reportedId === ended.id) &&
    (isReporting || latest?.id !== ended.id)
  const isDeleted = useContext(DeletedChallenge)

  // The note stays open when the work runs out, so that nothing typed is lost.
  if (!acceptsWork(challenge) && !isNoting && !ended) return null
  // A deleted challenge takes no work, so that the heading would stand alone.
  if (isDeleted && claims.length === 0 && !isNoting && !ended) return null
  return (
    <TitledSection
      title={text.workingNow}
      action={
        canStart && (
          <PendingButton
            ref={startButton}
            size="sm"
            icon={PlayIcon}
            label={text.startWork}
            pendingLabel={text.startingWork}
            pending={isStarting}
            onClick={async () => {
              setIsStarting(true)
              // Once the work has started, the button is gone.
              await start(challenge, { elementToFocus: () => ownItem.current })
              setIsStarting(false)
            }}
          />
        )
      }
    >
      {claims.length > 0 && (
        <WorkingMembers
          claims={claims}
          ownItem={ownItem}
          ownActions={
            own &&
            !isNoting && (
              <div className="flex flex-wrap gap-x-1 pt-1 pl-5">
                <PendingButton
                  variant="secondary"
                  size="sm"
                  className="mr-1 text-foreground"
                  icon={CircleStopIcon}
                  label={text.endWork}
                  pendingLabel={text.endingWork}
                  pending={isEnding}
                  onClick={async () => {
                    // A result that is being written stays with its own work.
                    if (!isReporting) setEndedId(own.id)
                    setIsEnding(true)
                    await release(challenge, own, () => startButton.current)
                    setIsEnding(false)
                  }}
                />
                <Button
                  ref={noteButton}
                  variant="ghost"
                  size="sm"
                  className="text-foreground"
                  onClick={() => setIsNoting(true)}
                >
                  {own.note ? text.editWorkNote : text.addWorkNote}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-foreground"
                  onClick={() => renew(challenge, own)}
                >
                  {text.renew}
                </Button>
              </div>
            )
          }
        />
      )}
      {isNoting && (
        <WorkNote
          challenge={challenge}
          note={own?.note}
          onClose={() => setIsNoting(false)}
          elementToFocus={() => noteButton.current ?? startButton.current}
        />
      )}
      {showsEnded && (
        <div className="pt-2 text-muted-foreground">
          <WorkResult
            challenge={challenge}
            claim={ended}
            elementToFocus={() => latestText.current}
            onOpenChange={(open) => {
              setIsReporting(open)
              if (open) setReportedId(ended.id)
            }}
          />
        </div>
      )}
      {latest && !(showsEnded && latest.id === ended.id) && (
        <LatestResult ref={latestText} claim={latest} />
      )}
    </TitledSection>
  )
}
