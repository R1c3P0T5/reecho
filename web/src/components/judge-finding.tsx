import type { Finding, VerdictDetails } from "@/api"
import { FindingText } from "@/components/finding-text"
import { TitledDialog } from "@/components/titled-dialog"
import { UntrustedText } from "@/components/untrusted-text"
import { VerdictConflict } from "@/components/verdict-conflict"
import { VerdictForm } from "@/components/verdict-form"
import { useFindingControl } from "@/hooks/use-finding-control"
import type { JudgementQuestion } from "@/hooks/use-verdicts"
import { useText } from "@/i18n/language"
import { judgementsOf, possibleOriginals } from "@/judgements"

type Props = {
  question: JudgementQuestion
  findings: Finding[]
  onClose: () => void
  onSubmit: (verdict: VerdictDetails) => Promise<void>
  elementToFocus: () => HTMLElement | null
}

/** Asks why the status of a finding changes. */
export function JudgeFinding({
  question: { finding, judgement, open, hasConflict },
  findings,
  onClose,
  onSubmit,
  elementToFocus,
}: Props) {
  const text = useText()
  const { challenge } = useFindingControl()
  const subject = `${challenge.id} #${finding.number} ${judgement}`
  const isConflicting =
    hasConflict && !judgementsOf[finding.status].includes(judgement)
  return (
    <TitledDialog
      title={text.judgements[judgement].title(`#${finding.number}`)}
      open={open}
      onOpenChange={onClose}
      elementToFocus={elementToFocus}
    >
      {hasConflict ? (
        <FindingText finding={finding} />
      ) : (
        <p className="wrap-anywhere font-medium">
          <UntrustedText>{finding.title}</UntrustedText>
        </p>
      )}
      {isConflicting ? (
        <VerdictConflict status={finding.status} subject={subject} />
      ) : (
        <VerdictForm
          subject={subject}
          finding={finding}
          judgement={judgement}
          originals={possibleOriginals(finding, findings)}
          onSubmit={async (verdict) => {
            await onSubmit(verdict)
            onClose()
          }}
        />
      )}
    </TitledDialog>
  )
}
