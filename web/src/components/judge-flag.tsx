import { useState } from "react"

import { type FullChallenge, RequestError } from "@/api"
import { DecisionConflict } from "@/components/decision-conflict"
import { FlagJudgmentForm } from "@/components/flag-judgment-form"
import { InPlaceForm } from "@/components/in-place-form"
import { flagElement } from "@/flags"
import { type FlagQuestion, useFlagControl } from "@/hooks/use-flag-control"
import { useText } from "@/i18n/language"

type Props = { challenge: FullChallenge; question: FlagQuestion }

/** Asks for a note before a flag gets another status. */
export function JudgeFlag({ challenge, question }: Props) {
  const text = useText()
  const { closeQuestion } = useFlagControl()
  const { id } = question.flag
  const { title } = text.flagJudgments[question.to]
  return (
    <InPlaceForm
      label={title}
      onClose={() => closeQuestion(id)}
      elementToFocus={() => flagElement(id)}
    >
      <h3 className="font-medium">{title}</h3>
      <Question challenge={challenge} question={question} />
    </InPlaceForm>
  )
}

function Question({ challenge, question }: Props) {
  const { flag, to } = question
  const { answer } = useFlagControl()
  const text = useText()
  const [refusedNote, setRefusedNote] = useState<string>()
  const { status } = challenge.flags.find(({ id }) => id === flag.id) ?? flag

  async function submit(note: string) {
    try {
      await answer(question, note)
    } catch (error) {
      const isConflict =
        error instanceof RequestError && error.code === "flag_changed"
      if (isConflict) setRefusedNote(note)
      throw error
    }
  }

  return (
    <>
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
