import { Form } from "@base-ui/react/form"
import { useRef } from "react"

import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { FormFields } from "@/components/form-fields"
import { NoteField, oneLine } from "@/components/note-field"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"

type Props = {
  label: string
  /** Asks for the note where it is required. */
  missing?: string
  submitLabel: string
  onSubmit: (note: string) => Promise<void>
}

export function StateNoteForm({
  label,
  missing,
  submitLabel,
  onSubmit,
}: Props) {
  const text = useText()
  const entered = useRef("")
  useUnsavedInput(() => entered.current.trim() !== "")
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit<{
    note: string
  }>(({ note }) => onSubmit(oneLine(note)), {
    invalid_state_note: "note",
    state_note_required: "note",
  })
  return (
    <Form<{ note: string }>
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <FormFields pending={pending}>
        <NoteField
          label={label}
          hint={text.stateNote.hint}
          missing={missing}
          onChange={(note) => {
            entered.current = note
          }}
        />
      </FormFields>
      {formFailure && <FailureMessage failure={formFailure} />}
      <DialogActions
        submitLabel={submitLabel}
        pendingLabel={text.moving}
        pending={pending}
      />
    </Form>
  )
}
