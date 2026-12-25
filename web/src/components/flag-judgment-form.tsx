import { Form } from "@base-ui/react/form"
import { useRef } from "react"

import type { Flag, FlagStatus, FullChallenge } from "@/api"
import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { FlagConsequence } from "@/components/flag-consequence"
import { FormFields } from "@/components/form-fields"
import { NoteField, oneLine } from "@/components/note-field"
import { stateAfterJudgment } from "@/flags"
import { useFieldErrors } from "@/hooks/use-field-errors"
import { useLateReport } from "@/hooks/use-late-failure"
import { useSubmit } from "@/hooks/use-submit"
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
  useUnsavedInput(() => entered.current.trim() !== "")
  const reportLate = useLateReport(challenge, (text) =>
    // The note can hold a flag by mistake, so nothing keeps it.
    entered.current.trim()
      ? text.sentences(text.flagNotJudged, text.flagNoteLost)
      : text.flagNotJudged
  )
  const { submit, failure, pending } = useSubmit<{ note: string }>(({ note }) =>
    reportLate(onSubmit(oneLine(note)))
  )
  const fieldErrors = useFieldErrors(failure, { invalid_flag_note: "note" })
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
        next={stateAfterJudgment(challenge, flag, to)}
      />
      {failure && !fieldErrors && !pending && (
        <FailureMessage failure={failure} />
      )}
      <DialogActions
        submitLabel={text.flagJudgments[to].action}
        pendingLabel={text.saving}
        pending={pending}
      />
    </Form>
  )
}
