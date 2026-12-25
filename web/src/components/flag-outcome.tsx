import type { ChallengeState, FlagStatus } from "@/api"
import { Notice } from "@/components/notice"
import { flagElement } from "@/flags"
import { useText } from "@/i18n/language"

/** What came of saving a flag. */
export type SavingOutcome = {
  id: string
  /** The status of the earlier flag with the same text, if there was one. */
  earlierStatus?: FlagStatus
  hasOtherFormat: boolean
  /** The state of the challenge after it. */
  state: ChallengeState
}

type Props = { outcome?: SavingOutcome; onDismiss: () => void }

/** Announces the outcome, and shows what the user has to know before they submit the flag. */
export function FlagOutcome({ outcome, onDismiss }: Props) {
  const text = useText()
  const warnings: string[] = []
  if (outcome?.earlierStatus) {
    const status = text.flagStatuses[outcome.earlierStatus]
    warnings.push(text.flagKnown(status))
  }
  if (outcome?.hasOtherFormat) warnings.push(text.flagFormatMismatch)
  const success = outcome &&
    !outcome.earlierStatus && [
      text.flagSaved,
      text.stateIs(text.states[outcome.state]),
    ]
  return (
    <>
      <p aria-live="polite" className="sr-only">
        {outcome && [...(success || []), ...warnings].reduce(text.sentences)}
      </p>
      {outcome && warnings.length > 0 && (
        <Notice
          onDismiss={onDismiss}
          elementToFocus={() => flagElement(outcome.id)}
        >
          {warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
        </Notice>
      )}
    </>
  )
}
