import { Field } from "@base-ui/react/field"
import { Form } from "@base-ui/react/form"

import type { ClaimDetails } from "@/api"
import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { FormField } from "@/components/form-field"
import { FormFields } from "@/components/form-fields"
import { Textarea } from "@/components/ui/textarea"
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
    ({ note, minutes }) =>
      // The server refuses line breaks.
      onSubmit({ note: note.trim().replace(/\s+/g, " "), minutes })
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
        <FormField
          name="note"
          label={text.workNote}
          hint={text.workNoteHint}
          validate={(note) =>
            String(note).trim() ? null : text.workNoteMissing
          }
        >
          <Field.Control defaultValue="" aria-required render={<Textarea />} />
        </FormField>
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
