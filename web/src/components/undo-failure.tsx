import { Notice } from "@/components/notice"
import { findingOrHeading } from "@/findings"
import type { FailedUndo } from "@/hooks/use-verdicts"
import { describeFailure } from "@/i18n/describe-failure"
import { useText } from "@/i18n/language"

type Props = FailedUndo & { onDismiss: () => void }

export function UndoFailure({ number, failure, onDismiss }: Props) {
  const text = useText()
  return (
    <Notice
      role="alert"
      onDismiss={onDismiss}
      elementToFocus={() => findingOrHeading(number)}
    >
      <p>
        {text.sentences(
          text.notUndone(`#${number}`),
          describeFailure(failure, text)
        )}
      </p>
    </Notice>
  )
}
