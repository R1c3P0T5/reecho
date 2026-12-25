import { type ReactNode, useMemo, useState } from "react"

import type { Challenge, Claim, ClaimDetails, RequestError } from "@/api"
import { ItemNotice } from "@/components/item-notice"
import {
  type ClaimControl,
  ClaimControlContext,
  type ElementToFocus,
  type StartOptions,
} from "@/hooks/use-claim-control"
import { type FailedChange, useLateFailure } from "@/hooks/use-late-failure"
import { useStableCallback } from "@/hooks/use-stable-callback"
import { describeFailure } from "@/i18n/describe-failure"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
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

/** Gives what is below it the actions about work, with their failures. */
export function ClaimControls({
  onClaim,
  onRenew,
  onRelease,
  onReport,
  children,
}: Props) {
  const text = useText()
  const [failed, setFailed] = useState<FailedChange>()
  const takeOverLate = useLateFailure()
  const [outcome, setOutcome] = useState("")

  async function change(
    challenge: Challenge,
    request: Promise<void>,
    describe: (challenge: string) => string,
    elementToFocus?: ElementToFocus
  ) {
    setFailed(undefined)
    setOutcome("")
    try {
      await request
      setOutcome(describe(visibleText(challenge.name)))
      // The change can have removed what had the focus.
      requestAnimationFrame(() => {
        if (document.activeElement === document.body)
          elementToFocus?.()?.focus()
      })
    } catch (error) {
      if (takeOverLate(challenge, error)) return
      setFailed({ challenge, failure: error as RequestError })
    }
  }
  const start = useStableCallback(
    (challenge: Challenge, { finding, elementToFocus }: StartOptions = {}) => {
      return change(
        challenge,
        onClaim(challenge, { finding }),
        text.workStarted,
        elementToFocus
      )
    }
  )
  const renew = useStableCallback((challenge: Challenge, claim: Claim) => {
    change(challenge, onRenew(challenge, claim), text.workRenewed)
  })
  const release = useStableCallback(
    (challenge: Challenge, claim: Claim, elementToFocus?: ElementToFocus) => {
      return change(
        challenge,
        onRelease(challenge, claim),
        text.workEnded,
        elementToFocus
      )
    }
  )
  const writeNote = useStableCallback(
    async (challenge: Challenge, note: string) => {
      try {
        await onClaim(challenge, { note })
      } catch (error) {
        if (!takeOverLate(challenge, error)) throw error
      }
    }
  )
  const report = useStableCallback(onReport)
  const control: ClaimControl = useMemo(
    () => ({ start, renew, release, writeNote, report }),
    [start, renew, release, writeNote, report]
  )

  return (
    <ClaimControlContext value={control}>
      {children}
      <p aria-live="polite" className="sr-only">
        {outcome}
      </p>
      {failed && (
        <ItemNotice
          itemName={failed.challenge.name}
          message={describeFailure(failed.failure, text)}
          onDismiss={() => setFailed(undefined)}
        />
      )}
    </ClaimControlContext>
  )
}
