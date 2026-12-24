import { type ReactNode, useMemo, useState } from "react"

import type {
  Challenge,
  Claim,
  ClaimDetails,
  Finding,
  RequestError,
} from "@/api"
import { ChallengeNotice } from "@/components/challenge-notice"
import { ClaimDialog } from "@/components/claim-dialog"
import {
  type ClaimControl,
  ClaimControlContext,
  type ClaimOptions,
  type ElementToFocus,
} from "@/hooks/use-claim-control"
import { type FailedChange, useLateFailure } from "@/hooks/use-late-failure"
import { useStableCallback } from "@/hooks/use-stable-callback"
import { describeFailure } from "@/i18n/describe-failure"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  challenges: Challenge[]
  /** Those of the challenge, where the page has them. */
  findings?: Finding[]
  onClaim: (challenge: Challenge, work: ClaimDetails) => Promise<void>
  onRenew: (challenge: Challenge, claim: Claim) => Promise<void>
  onRelease: (challenge: Challenge, claim: Claim) => Promise<void>
  onReport: (
    challenge: Challenge,
    claim: Claim,
    result: string
  ) => Promise<void>
  children: ReactNode
}

/** Gives the menus below it the actions about work, with their dialog and their failures. */
export function ClaimControls({
  challenges,
  findings,
  onClaim,
  onRenew,
  onRelease,
  onReport,
  children,
}: Props) {
  const text = useText()
  const [asked, setAsked] = useState<{
    challenge: Challenge
    finding?: number
    elementToFocus: ElementToFocus
    open: boolean
  }>()
  const [failed, setFailed] = useState<FailedChange>()
  const takeOverLate = useLateFailure()
  const [outcome, setOutcome] = useState("")

  const openClaimDialog = useStableCallback(
    (
      challenge: Challenge,
      { finding, elementToFocus = () => null }: ClaimOptions = {}
    ) => {
      setFailed(undefined)
      setAsked({ challenge, finding, elementToFocus, open: true })
    }
  )

  async function change(
    challenge: Challenge,
    request: Promise<void>,
    describe: (challenge: string) => string
  ) {
    setFailed(undefined)
    setOutcome("")
    try {
      await request
      setOutcome(describe(visibleText(challenge.name)))
    } catch (error) {
      if (takeOverLate(challenge, error)) return
      setFailed({ challenge, failure: error as RequestError })
    }
  }
  const renew = useStableCallback((challenge: Challenge, claim: Claim) => {
    change(challenge, onRenew(challenge, claim), text.workRenewed)
  })
  const release = useStableCallback((challenge: Challenge, claim: Claim) => {
    change(challenge, onRelease(challenge, claim), text.workEnded)
  })
  const report = useStableCallback(onReport)
  const control: ClaimControl = useMemo(
    () => ({ openClaimDialog, renew, release, report }),
    [openClaimDialog, renew, release, report]
  )

  async function claim(challenge: Challenge, work: ClaimDetails) {
    try {
      await onClaim(challenge, work)
    } catch (error) {
      if (!takeOverLate(challenge, error)) throw error
    }
  }

  // The dialog lists the claims of the others as they change.
  const claimTarget =
    asked &&
    (challenges.find(({ id }) => id === asked.challenge.id) ?? asked.challenge)
  return (
    <ClaimControlContext value={control}>
      {children}
      <p aria-live="polite" className="sr-only">
        {outcome}
      </p>
      {asked && claimTarget && (
        <ClaimDialog
          challenge={claimTarget}
          findings={findings}
          finding={asked.finding}
          elementToFocus={asked.elementToFocus}
          open={asked.open}
          // The closing dialog still shows the challenge.
          onClose={() => setAsked({ ...asked, open: false })}
          onSubmit={(work) => claim(claimTarget, work)}
        />
      )}
      {failed && (
        <ChallengeNotice
          challengeName={failed.challenge.name}
          message={describeFailure(failed.failure, text)}
          onDismiss={() => setFailed(undefined)}
        />
      )}
    </ClaimControlContext>
  )
}
