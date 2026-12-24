import { useState } from "react"

import type { Finding, RequestError, VerdictDetails } from "@/api"
import { useNow } from "@/hooks/use-now"
import { canUndo, type Judgement } from "@/judgements"

export type JudgementQuestion = {
  /** The version that the user sees, so that the server refuses a verdict on one that another member changed. */
  finding: Finding
  judgement: Judgement
  open: boolean
  /** Whether the server refused the verdict because the finding had changed. */
  hasConflict: boolean
}

/** The last verdict of the user. */
type Judged = {
  /** The finding as the user judged it. */
  finding: Finding
  judgement: Judgement
  /** The version that the verdict made. */
  version: number
}

export type FailedUndo = { number: number; failure: RequestError }

type Options = {
  /** The findings as they are now. */
  findings: Finding[]
  /** Gives a finding as it is now. */
  load: (number: number) => Promise<Finding>
  onJudge: (
    number: number,
    version: number,
    verdict: VerdictDetails
  ) => Promise<Finding>
  /** Takes back the verdict that made a version of a finding. */
  onUndo: (number: number, version: number) => Promise<void>
}

/** Asks why the user judges a finding, and lets them take the verdict back for a while. */
export function useVerdicts({ findings, load, onJudge, onUndo }: Options) {
  const [question, setQuestion] = useState<JudgementQuestion>()
  const [judged, setJudged] = useState<Judged>()
  /** The number of the finding whose last verdict the user took back. */
  const [undone, setUndone] = useState<number>()
  const [failedUndo, setFailedUndo] = useState<FailedUndo>()
  const now = useNow()

  const latest = (finding: Finding) =>
    findings.find(({ number }) => number === finding.number) ?? finding

  async function answer(verdict: VerdictDetails) {
    if (!question) return
    const { finding, judgement } = question
    const { number } = finding
    try {
      const { version } = await onJudge(number, finding.version, verdict)
      setJudged({ finding, judgement, version })
    } catch (error) {
      if ((error as RequestError).code === "version_conflict") {
        const finding = await load(number)
        setQuestion(
          (current) => current && { ...current, finding, hasConflict: true }
        )
      }
      throw error
    }
  }

  async function undo({ finding: { number }, version }: Judged) {
    setFailedUndo(undefined)
    try {
      await onUndo(number, version)
      setJudged(undefined)
      setUndone(number)
    } catch (error) {
      const failure = error as RequestError
      if (failure.code === "undo_not_allowed") setJudged(undefined)
      setFailedUndo({ number, failure })
    }
  }

  const isUndoable =
    judged && canUndo(latest(judged.finding), judged.version, now)
  return {
    ask: (finding: Finding, judgement: Judgement) => {
      setUndone(undefined)
      setFailedUndo(undefined)
      setQuestion({ finding, judgement, open: true, hasConflict: false })
    },
    question,
    answer,
    // The closing dialog still shows the question.
    closeQuestion: () =>
      setQuestion((current) => current && { ...current, open: false }),
    /** The last verdict, as long as the user can take it back. */
    judged: isUndoable ? judged : undefined,
    undo,
    dismissJudged: () => setJudged(undefined),
    undone,
    failedUndo,
    dismissFailedUndo: () => setFailedUndo(undefined),
  }
}
