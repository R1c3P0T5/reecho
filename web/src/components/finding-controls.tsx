import { type ReactNode, useMemo, useRef, useState } from "react"

import {
  type Comment,
  type Finding,
  type FindingDetails,
  type FullChallenge,
  getChallenge,
  type VerdictDetails,
} from "@/api"
import { VerdictNotices } from "@/components/verdict-notices"
import { FindingControlContext } from "@/hooks/use-finding-control"
import { useStableCallback } from "@/hooks/use-stable-callback"
import { useVerdicts } from "@/hooks/use-verdicts"

type Props = {
  challenge: FullChallenge
  onComment: (text: string, finding: number) => Promise<Comment>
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

/** Gives the findings below it their actions, and keeps which of them have a form open. */
export function FindingControls({
  challenge,
  onComment,
  onEdit,
  onJudge,
  onUndo,
  children,
}: Props) {
  const { findings } = challenge
  /** The findings in edit, each as it was when the edit began. */
  const [edited, setEdited] = useState<ReadonlyMap<number, Finding>>(new Map())
  const [openCommentForms, setOpenCommentForms] = useState<readonly number[]>(
    []
  )
  const [menuFinding, setMenuFinding] = useState<number>()
  const closeMenu = useStableCallback((number: number) =>
    setMenuFinding((current) => (current === number ? undefined : current))
  )
  const commentToFocus = useRef<number>(undefined)
  const takeCommentFocus = useStableCallback((number: number) => {
    if (commentToFocus.current !== number) return false
    commentToFocus.current = undefined
    return true
  })
  const { ask, questions, answer, closeQuestion, ...verdicts } = useVerdicts({
    findings,
    load,
    onJudge,
    onUndo,
  })
  const judge = useStableCallback(ask)
  const comment = useStableCallback((finding: Finding, text: string) =>
    onComment(text, finding.number)
  )
  const closeEdit = useStableCallback((number: number) =>
    setEdited((current) => {
      const next = new Map(current)
      next.delete(number)
      return next
    })
  )
  const answerQuestion = useStableCallback(answer)
  const closeAsked = useStableCallback(closeQuestion)
  const loadFinding = useStableCallback(load)
  const editFinding = useStableCallback(onEdit)
  const judgedNumber = verdicts.judged?.finding.number
  const actions = useMemo(
    () => ({
      challenge,
      comment,
      openCommentForms,
      toggleCommentForm: ({ number }: Finding) => {
        const isOpen = openCommentForms.includes(number)
        commentToFocus.current = isOpen ? undefined : number
        setOpenCommentForms((current) =>
          isOpen
            ? current.filter((each) => each !== number)
            : [...current, number]
        )
      },
      closeCommentForm: ({ number }: Finding) =>
        setOpenCommentForms((current) =>
          current.filter((each) => each !== number)
        ),
      takeCommentFocus,
      judgedNumber,
      menuFinding,
      openMenu: setMenuFinding,
      closeMenu,
      edited,
      edit: (finding: Finding) =>
        setEdited((current) => new Map(current).set(finding.number, finding)),
      closeEdit,
      load: loadFinding,
      save: editFinding,
      questions,
      judge,
      answer: answerQuestion,
      closeQuestion: closeAsked,
    }),
    [
      challenge,
      comment,
      openCommentForms,
      takeCommentFocus,
      judgedNumber,
      menuFinding,
      closeMenu,
      edited,
      questions,
      judge,
      closeEdit,
      loadFinding,
      editFinding,
      answerQuestion,
      closeAsked,
    ]
  )

  async function load(wanted: number) {
    const { findings } = await getChallenge(challenge.id)
    // Findings are never deleted.
    return findings.find(({ number }) => number === wanted) as Finding
  }

  return (
    <FindingControlContext value={actions}>
      {children}
      <VerdictNotices {...verdicts} />
    </FindingControlContext>
  )
}
