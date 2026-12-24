import { Form } from "@base-ui/react/form"

import type { ClaimDetails } from "@/api"
import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { FormFields } from "@/components/form-fields"
import { NoteField, oneLine } from "@/components/note-field"
import { WorkMinutesField } from "@/components/work-minutes-field"
import { useFieldErrors } from "@/hooks/use-field-errors"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"

export function ClaimForm({
  onSubmit,
}: {
  onSubmit: (work: ClaimDetails) => Promise<void>
}) {
  const text = useText()
  const { submit, failure, pending } = useSubmit<ClaimDetails>(
    ({ note, minutes }) => onSubmit({ note: oneLine(note), minutes })
  )
  const fieldErrors = useFieldErrors(failure, {
    invalid_claim_note: "note",
    invalid_claim_minutes: "minutes",
  })
  return (
    <Form<ClaimDetails>
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <FormFields pending={pending}>
        <NoteField
          label={text.workNote}
          hint={text.workNoteHint}
          missing={text.workNoteMissing}
        />
        <WorkMinutesField name="minutes" />
      </FormFields>
      {failure && !fieldErrors && !pending && (
        <FailureMessage failure={failure} />
      )}
      <DialogActions
        submitLabel={text.start}
        pendingLabel={text.starting}
        pending={pending}
      />
    </Form>
  )
}
