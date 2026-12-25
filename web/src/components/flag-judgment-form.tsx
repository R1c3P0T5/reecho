import { Form } from "@base-ui/react/form"
import { useRef } from "react"

import type { Flag, FlagStatus, FullChallenge } from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { FlagConsequence } from "@/components/flag-consequence"
import { FormActions } from "@/components/form-actions"
import { FormFields } from "@/components/form-fields"
import { NoteField, oneLine } from "@/components/note-field"
import { stateAfterJudgment } from "@/flags"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useLateReport } from "@/hooks/use-late-failure"
import { useNow } from "@/hooks/use-now"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"

type Props = {
  challenge: FullChallenge
  flag: Flag
  to: FlagStatus
  onSubmit: (note: string) => Promise<void>
}

export function FlagJudgmentForm({ challenge, flag, to, onSubmit }: Props) {
  const text = useText()
  const entered = useRef("")
  const now = useNow()
  useUnsavedInput(() => entered.current.trim() !== "")
  const reportLate = useLateReport(challenge, (text) =>
    // The note can hold a flag by mistake, so nothing keeps it.
    entered.current.trim()
      ? text.sentences(text.flagNotJudged, text.flagNoteLost)
      : text.flagNotJudged
  )
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit<{
    note: string
  }>(({ note }) => reportLate(onSubmit(oneLine(note))), {
    invalid_flag_note: "note",
  })
  return (
    <Form<{ note: string }>
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <FormFields pending={pending}>
        <NoteField
          label={text.flagNote}
          hint={text.stateNote.hint}
          onChange={(note) => {
            entered.current = note
          }}
        />
      </FormFields>
      <FlagConsequence
        current={challenge.state}
        next={stateAfterJudgment(challenge, flag, to, now)}
      />
      {formFailure && <FailureMessage failure={formFailure} />}
      <FormActions
        submitLabel={text.flagJudgments[to].action}
        pendingLabel={text.saving}
        pending={pending}
      />
    </Form>
  )
}
