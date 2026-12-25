import type { FindingStatus } from "@/api"
import { DecisionConflict } from "@/components/decision-conflict"
import { useDraft } from "@/hooks/use-draft"
import { useText } from "@/i18n/language"

type Props = {
  /** What the finding has become meanwhile. */
  status: FindingStatus
  /** Names the decision, whose note was not sent. */
  subject: string
}

export function VerdictConflict({ status, subject }: Props) {
  const text = useText()
  const { note } = useDraft<{ note: string }>(subject).initial
  return (
    <DecisionConflict
      message={text.verdictConflict(text.findingStatuses[status])}
      note={note}
    />
  )
}
