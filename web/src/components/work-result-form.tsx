import { Form } from "@base-ui/react/form"
import { useRef } from "react"

import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { FormFields } from "@/components/form-fields"
import { NoteField, oneLine } from "@/components/note-field"
import { useFieldErrors } from "@/hooks/use-field-errors"
import { useSubmit } from "@/hooks/use-submit"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"

type Values = { note: string }

type Props = { onSubmit: (result: string) => Promise<void> }

export function WorkResultForm({ onSubmit }: Props) {
  const text = useText()
  const entered = useRef("")
  useUnsavedInput(() => entered.current.trim() !== "")
  const { submit, failure, pending } = useSubmit<Values>(({ note }) =>
    onSubmit(oneLine(note))
  )
  const fieldErrors = useFieldErrors(failure, { invalid_claim_result: "note" })
  return (
    <Form<Values>
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <FormFields pending={pending}>
        <NoteField
          label={text.workResult}
          hint={text.workNoteHint}
          missing={text.workResultMissing}
          onChange={(result) => {
            entered.current = result
          }}
        />
      </FormFields>
      {failure && !fieldErrors && !pending && (
        <FailureMessage failure={failure} />
      )}
      <DialogActions
        submitLabel={text.save}
        pendingLabel={text.saving}
        pending={pending}
      />
    </Form>
  )
}
