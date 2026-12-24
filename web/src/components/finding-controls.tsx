import { type ReactNode, useMemo, useState } from "react"

import {
  type Finding,
  type FindingDetails,
  type FullChallenge,
  getChallenge,
  type VerdictDetails,
} from "@/api"
import { EditFinding } from "@/components/edit-finding"
import { JudgeFinding } from "@/components/judge-finding"
import { VerdictNotices } from "@/components/verdict-notices"
import { findingOrHeading } from "@/findings"
import { FindingControlContext } from "@/hooks/use-finding-control"
import { useStableCallback } from "@/hooks/use-stable-callback"
import { useVerdicts } from "@/hooks/use-verdicts"

type Props = {
  challenge: FullChallenge
  onEdit: (
    number: number,
    version: number,
    changes: Partial<FindingDetails>
  ) => Promise<void>
  onJudge: (
    number: number,
    version: number,
    verdict: VerdictDetails
  ) => Promise<Finding>
  /** Takes back the verdict that made a version of a finding. */
  onUndo: (number: number, version: number) => Promise<void>
  children: ReactNode
}

/** Gives the findings below it their actions, with the dialogs. They outlast a finding that leaves the list. */
export function FindingControls({
  challenge,
  onEdit,
  onJudge,
  onUndo,
  children,
}: Props) {
  const { findings } = challenge
  const [edited, setEdited] = useState<{ finding: Finding; open: boolean }>()
  const { ask, question, answer, closeQuestion, ...verdicts } = useVerdicts({
    findings,
    load,
    onJudge,
    onUndo,
  })
  const judge = useStableCallback(ask)
  const judgedNumber = verdicts.judged?.finding.number
  const actions = useMemo(
    () => ({
      challenge,
      judgedNumber,
      edit: (finding: Finding) => setEdited({ finding, open: true }),
      judge,
    }),
    [challenge, judgedNumber, judge]
  )

  async function load(wanted: number) {
    const { findings } = await getChallenge(challenge.id)
    // Findings are never deleted.
    return findings.find(({ number }) => number === wanted) as Finding
  }

  return (
    <FindingControlContext value={actions}>
      {children}
      {edited && (
        <EditFinding
          finding={edited.finding}
          findings={findings}
          load={() => load(edited.finding.number)}
          open={edited.open}
          onClose={() => setEdited({ ...edited, open: false })}
          onSave={(version, changes) =>
            onEdit(edited.finding.number, version, changes)
          }
          elementToFocus={() => findingOrHeading(edited.finding.number)}
        />
      )}
      {question && (
        <JudgeFinding
          question={question}
          findings={findings}
          onClose={closeQuestion}
          onSubmit={answer}
          elementToFocus={() => findingOrHeading(question.finding.number)}
        />
      )}
      <VerdictNotices {...verdicts} />
    </FindingControlContext>
  )
}
