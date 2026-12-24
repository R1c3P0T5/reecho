import { Field } from "@base-ui/react/field"
import { Form } from "@base-ui/react/form"

import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { FormField } from "@/components/form-field"
import { FormFields } from "@/components/form-fields"
import { Textarea } from "@/components/ui/textarea"
import { useFieldErrors } from "@/hooks/use-field-errors"
import { useSubmit } from "@/hooks/use-submit"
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
  const { submit, failure, pending } = useSubmit<{ note: string }>(
    // The server refuses line breaks.
    ({ note }) => onSubmit(note.trim().replace(/\s+/g, " "))
  )
  const fieldErrors = useFieldErrors(failure, {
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
        <FormField
          name="note"
          label={label}
          hint={text.stateNote.hint}
          validate={(note) => (String(note).trim() ? null : (missing ?? null))}
        >
          <Field.Control
            defaultValue=""
            aria-required={missing !== undefined}
            render={<Textarea />}
          />
        </FormField>
      </FormFields>
      {failure && !fieldErrors && !pending && (
        <FailureMessage failure={failure} />
      )}
      <DialogActions
        submitLabel={submitLabel}
        pendingLabel={text.moving}
        pending={pending}
      />
    </Form>
  )
}
