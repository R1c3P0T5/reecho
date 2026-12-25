import { type ReactNode, useMemo, useState } from "react"

import type {
  Flag,
  FlagDetails,
  FlagJudgmentDetails,
  FlagStatus,
  FullChallenge,
  SavedFlag,
} from "@/api"
import { FlagForm } from "@/components/flag-form"
import { type FlagChange, FlagOutcome } from "@/components/flag-outcome"
import { FormDialog } from "@/components/form-dialog"
import { JudgeFlag } from "@/components/judge-flag"
import { flagElement, stateAfterJudgment, stateAfterSaving } from "@/flags"
import { FlagControlContext } from "@/hooks/use-flag-control"
import { useFlagsLink } from "@/hooks/use-flags-link"
import { useText } from "@/i18n/language"

type Question = { flag: Flag; flagText: string; to: FlagStatus }

type Props = {
  challenge: FullChallenge
  /** The flag format of the competition, or empty. */
  flagFormat: string
  onSave: (details: FlagDetails) => Promise<SavedFlag>
  onJudge: (flagId: string, judgment: FlagJudgmentDetails) => Promise<void>
  children: ReactNode
}

/** Gives the flags below it their actions, with the dialogs. They outlast a change of the layout. */
export function FlagControls({
  challenge,
  flagFormat,
  onSave,
  onJudge,
  children,
}: Props) {
  const text = useText()
  useFlagsLink()
  const [isAdding, setIsAdding] = useState(false)
  // The question stays while its dialog fades out.
  const [question, setQuestion] = useState<Question>()
  const [isJudging, setIsJudging] = useState(false)
  const [change, setChange] = useState<FlagChange>()
  const [lastChanged, setLastChanged] = useState<string>()
  const control = useMemo(
    () => ({
      openFlagForm: () => {
        setChange(undefined)
        setIsAdding(true)
      },
      judge: (flag: Flag, flagText: string, to: FlagStatus) => {
        setChange(undefined)
        setQuestion({ flag, flagText, to })
        setIsJudging(true)
      },
      lastChanged,
    }),
    [lastChanged]
  )

  async function save(details: FlagDetails) {
    const { id, status, warning, isNew } = await onSave(details)
    setChange({
      kind: "saved",
      id,
      earlierStatus: isNew ? undefined : status,
      hasOtherFormat: warning === "flag_format_mismatch",
      state: stateAfterSaving(challenge.state),
    })
    setLastChanged(id)
    setIsAdding(false)
  }

  async function judge({ flag, to }: Question, note: string) {
    await onJudge(flag.id, { from: flag.status, to, note })
    setChange({
      kind: "judged",
      id: flag.id,
      status: to,
      state: stateAfterJudgment(challenge, flag, to),
    })
    setLastChanged(flag.id)
    setIsJudging(false)
  }

  return (
    <FlagControlContext value={control}>
      {children}
      <FormDialog
        title={text.newFlag}
        open={isAdding}
        onOpenChange={setIsAdding}
        elementToFocus={() => (change ? flagElement(change.id) : null)}
      >
        <FlagForm challenge={challenge} format={flagFormat} onSubmit={save} />
      </FormDialog>
      {question && (
        <JudgeFlag
          {...question}
          challenge={challenge}
          open={isJudging}
          onClose={() => setIsJudging(false)}
          onSubmit={(note) => judge(question, note)}
        />
      )}
      <FlagOutcome change={change} onDismiss={() => setChange(undefined)} />
    </FlagControlContext>
  )
}
