import type { Finding } from "@/api"
import { FindingText } from "@/components/finding-text"
import { InPlaceForm } from "@/components/in-place-form"
import { VerdictConflict } from "@/components/verdict-conflict"
import { VerdictForm } from "@/components/verdict-form"
import { findingAction, findingOrHeading } from "@/findings"
import { useFindingControl } from "@/hooks/use-finding-control"
import type { JudgementQuestion } from "@/hooks/use-verdicts"
import { useText } from "@/i18n/language"
import { judgementsOf, possibleOriginals } from "@/judgements"

type Props = { question: JudgementQuestion; findings: Finding[] }

/** Asks why the status of a finding changes. */
export function JudgeFinding({ question, findings }: Props) {
  const text = useText()
  const { challenge, answer, closeQuestion } = useFindingControl()
  const { finding, judgement, hasConflict } = question
  const { number } = finding
  const subject = `${challenge.id} #${finding.number} ${judgement}`
  const isConflicting =
    hasConflict && !judgementsOf[finding.status].includes(judgement)
  return (
    <InPlaceForm
      label={text.judgements[judgement].title(`#${number}`)}
      onClose={() => closeQuestion(number)}
      elementToFocus={() =>
        findingAction(number, judgement) ?? findingOrHeading(number)
      }
    >
      <h4 className="font-medium">
        {text.judgements[judgement].title(`#${number}`)}
      </h4>
      {hasConflict && <FindingText finding={finding} />}
      {isConflicting ? (
        <VerdictConflict status={finding.status} subject={subject} />
      ) : (
        <VerdictForm
          subject={subject}
          finding={finding}
          judgement={judgement}
          originals={possibleOriginals(finding, findings)}
          onSubmit={async (verdict) => {
            await answer(question, verdict)
            closeQuestion(number)
          }}
        />
      )}
    </InPlaceForm>
  )
}
