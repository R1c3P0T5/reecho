import { createContext, useContext } from "react"

import type {
  Comment,
  Finding,
  FindingDetails,
  FullChallenge,
  VerdictDetails,
} from "@/api"
import type { JudgementQuestion } from "@/hooks/use-verdicts"
import type { Judgement } from "@/judgements"

/** What the actions of a finding can ask for. */
export type FindingControl = {
  challenge: FullChallenge
  comment: (finding: Finding, text: string) => Promise<Comment>
  /** The numbers of the findings whose comment form is open. */
  openCommentForms: readonly number[]
  toggleCommentForm: (finding: Finding) => void
  closeCommentForm: (finding: Finding) => void
  /** Whether the user has just opened the comment form of this finding. True once. */
  takeCommentFocus: (number: number) => boolean
  /** The number of the finding whose menu is open. */
  menuFinding?: number
  openMenu: (number: number) => void
  closeMenu: (number: number) => void
  /** The finding whose verdict the user can still take back. */
  judgedNumber?: number
  /** The findings in edit, each as it was when the edit began. */
  edited: ReadonlyMap<number, Finding>
  edit: (finding: Finding) => void
  closeEdit: (number: number) => void
  /** Gives a finding as it is now. */
  load: (number: number) => Promise<Finding>
  save: (
    number: number,
    version: number,
    changes: Partial<FindingDetails>
  ) => Promise<void>
  questions: ReadonlyMap<number, JudgementQuestion>
  judge: (finding: Finding, judgement: Judgement) => void
  answer: (
    question: JudgementQuestion,
    verdict: VerdictDetails
  ) => Promise<void>
  closeQuestion: (number: number) => void
}

export const FindingControlContext = createContext<FindingControl | null>(null)

export function useFindingControl() {
  const control = useContext(FindingControlContext)
  if (!control) throw new Error("no FindingControls above")
  return control
}
