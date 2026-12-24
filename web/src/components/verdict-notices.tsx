import { UndoFailure } from "@/components/undo-failure"
import { VerdictNotice } from "@/components/verdict-notice"
import { findingOrHeading } from "@/findings"
import type { useVerdicts } from "@/hooks/use-verdicts"
import { useText } from "@/i18n/language"

type Props = Pick<
  ReturnType<typeof useVerdicts>,
  | "judged"
  | "undo"
  | "dismissJudged"
  | "undone"
  | "failedUndo"
  | "dismissFailedUndo"
>

/** Tells the last verdict of the user, and lets them take it back. */
export function VerdictNotices({
  judged,
  undo,
  dismissJudged,
  undone,
  failedUndo,
  dismissFailedUndo,
}: Props) {
  const text = useText()
  const done =
    judged &&
    text.judgements[judged.judgement].done(`#${judged.finding.number}`)
  return (
    <>
      <p aria-live="polite" className="sr-only">
        {done && text.sentences(done, text.undoHint)}
        {undone && text.undone(`#${undone}`)}
      </p>
      {judged && done && (
        <VerdictNotice
          key={`${judged.finding.number}-${judged.version}`}
          message={done}
          onUndo={() => undo(judged)}
          onDismiss={dismissJudged}
          elementToFocus={() => findingOrHeading(judged.finding.number)}
        />
      )}
      {failedUndo && (
        <UndoFailure {...failedUndo} onDismiss={dismissFailedUndo} />
      )}
    </>
  )
}
