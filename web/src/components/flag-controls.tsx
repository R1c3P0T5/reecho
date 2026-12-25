import { type ReactNode, useMemo, useRef, useState } from "react"

import type {
  Flag,
  FlagDetails,
  FlagJudgmentDetails,
  FlagStatus,
  FullChallenge,
  SavedFlag,
} from "@/api"
import { type FlagChange, FlagOutcome } from "@/components/flag-outcome"
import { stateAfterJudgment, stateAfterSaving } from "@/flags"
import { FlagControlContext, type FlagQuestion } from "@/hooks/use-flag-control"
import { useFlagsLink } from "@/hooks/use-flags-link"
import { useStableCallback } from "@/hooks/use-stable-callback"
import { serverNow } from "@/server-clock"

type Props = {
  challenge: FullChallenge
  onSave: (details: FlagDetails) => Promise<SavedFlag>
  onJudge: (flagId: string, judgment: FlagJudgmentDetails) => Promise<void>
  children: ReactNode
}

/** Gives the flags below it their actions, and keeps their open forms over a change of the layout. */
export function FlagControls({ challenge, onSave, onJudge, children }: Props) {
  useFlagsLink()
  const [isAdding, setIsAdding] = useState(false)
  const [questions, setQuestions] = useState<ReadonlyMap<string, FlagQuestion>>(
    new Map()
  )
  const [change, setChange] = useState<FlagChange>()
  const [lastChanged, setLastChanged] = useState<string>()
  const saved = useRef<string>(undefined)

  const closeQuestion = useStableCallback((flagId: string) =>
    setQuestions((current) => {
      const next = new Map(current)
      next.delete(flagId)
      return next
    })
  )
  const save = useStableCallback(async (details: FlagDetails) => {
    const { id, status, warning, isNew } = await onSave(details)
    setChange({
      kind: "saved",
      id,
      earlierStatus: isNew ? undefined : status,
      hasOtherFormat: warning === "flag_format_mismatch",
      state: stateAfterSaving(challenge.state),
    })
    setLastChanged(id)
    saved.current = id
    setIsAdding(false)
  })
  const answer = useStableCallback(
    async ({ flag, to }: FlagQuestion, note: string) => {
      await onJudge(flag.id, { from: flag.status, to, note })
      setChange({
        kind: "judged",
        id: flag.id,
        status: to,
        state: stateAfterJudgment(challenge, flag, to, serverNow()),
      })
      setLastChanged(flag.id)
      closeQuestion(flag.id)
    }
  )
  const control = useMemo(
    () => ({
      isAdding,
      openFlagForm: () => {
        setChange(undefined)
        saved.current = undefined
        setIsAdding(true)
      },
      closeFlagForm: () => setIsAdding(false),
      savedFlag: () => saved.current,
      save,
      questions,
      judge: (flag: Flag, flagText: string, to: FlagStatus) => {
        setChange(undefined)
        setQuestions((current) =>
          new Map(current).set(flag.id, { flag, flagText, to })
        )
      },
      answer,
      closeQuestion,
      lastChanged,
    }),
    [isAdding, save, questions, answer, closeQuestion, lastChanged]
  )

  return (
    <FlagControlContext value={control}>
      {children}
      <FlagOutcome change={change} onDismiss={() => setChange(undefined)} />
    </FlagControlContext>
  )
}
