import type { ChallengeState, FlagStatus } from "@/api"
import { Notice } from "@/components/notice"
import { flagElement } from "@/flags"
import { useText } from "@/i18n/language"

/** What came of the last change of a flag. */
export type FlagChange = {
  id: string
  /** The state of the challenge after it. */
  state: ChallengeState
} & (
  | {
      kind: "saved"
      /** The status of the earlier flag with the same text, if there was one. */
      earlierStatus?: FlagStatus
      hasOtherFormat: boolean
    }
  | { kind: "judged"; status: FlagStatus }
)

type Props = { change?: FlagChange; onDismiss: () => void }

/** Announces the outcome, and shows what the user has to know before they submit the flag. */
export function FlagOutcome({ change, onDismiss }: Props) {
  const text = useText()
  if (!change) return <Announcement sentences={[]} />

  const state = text.stateIs(text.states[change.state])
  if (change.kind === "judged") {
    const { done } = text.flagJudgments[change.status]
    return <Announcement sentences={[done, state]} />
  }

  const { id, earlierStatus, hasOtherFormat } = change
  const warnings: string[] = []
  if (earlierStatus) {
    warnings.push(text.flagKnown(text.flagStatuses[earlierStatus]))
  }
  if (hasOtherFormat) warnings.push(text.flagFormatMismatch)
  return (
    <>
      <Announcement
        sentences={
          earlierStatus ? warnings : [text.flagSaved, state, ...warnings]
        }
      />
      {warnings.length > 0 && (
        <Notice onDismiss={onDismiss} elementToFocus={() => flagElement(id)}>
          {warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
        </Notice>
      )}
    </>
  )
}

/** Stays on the page while it is empty, because a new element would not be announced. */
function Announcement({ sentences }: { sentences: string[] }) {
  const text = useText()
  return (
    <p aria-live="polite" className="sr-only">
      {sentences.reduce((all, next) => text.sentences(all, next), "").trim()}
    </p>
  )
}
