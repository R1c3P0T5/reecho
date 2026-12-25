import { useState } from "react"

import {
  type Flag,
  type FlagStatus,
  type FullChallenge,
  RequestError,
} from "@/api"
import { DecisionConflict } from "@/components/decision-conflict"
import { FlagJudgmentForm } from "@/components/flag-judgment-form"
import { FlagText } from "@/components/flag-text"
import { FormDialog } from "@/components/form-dialog"
import { flagElement } from "@/flags"
import { useText } from "@/i18n/language"

type QuestionProps = {
  challenge: FullChallenge
  /** The flag as the user saw it. */
  flag: Flag
  flagText: string
  to: FlagStatus
  onSubmit: (note: string) => Promise<void>
}

type Props = QuestionProps & { open: boolean; onClose: () => void }

export function JudgeFlag({ open, onClose, ...question }: Props) {
  const text = useText()
  return (
    <FormDialog
      title={text.flagJudgments[question.to].title}
      open={open}
      onOpenChange={onClose}
      elementToFocus={() => flagElement(question.flag.id)}
    >
      <Question {...question} />
    </FormDialog>
  )
}

/** Starts anew each time the dialog opens. */
function Question({ challenge, flag, flagText, to, onSubmit }: QuestionProps) {
  const text = useText()
  const [refusedNote, setRefusedNote] = useState<string>()
  const { status } = challenge.flags.find(({ id }) => id === flag.id) ?? flag

  async function submit(note: string) {
    try {
      await onSubmit(note)
    } catch (error) {
      const isConflict =
        error instanceof RequestError && error.code === "flag_changed"
      if (isConflict) setRefusedNote(note)
      throw error
    }
  }

  return (
    <>
      <FlagText>{flagText}</FlagText>
      {refusedNote !== undefined && status !== flag.status ? (
        <DecisionConflict
          message={text.flagConflict(text.flagStatuses[status])}
          note={refusedNote}
        />
      ) : (
        <FlagJudgmentForm
          challenge={challenge}
          flag={flag}
          to={to}
          onSubmit={submit}
        />
      )}
    </>
  )
}
