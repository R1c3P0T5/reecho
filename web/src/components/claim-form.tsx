import { Form } from "@base-ui/react/form"

import type { ClaimDetails, Finding } from "@/api"
import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { FindingField } from "@/components/finding-field"
import { FormFields } from "@/components/form-fields"
import { NoteField, oneLine } from "@/components/note-field"
import { WorkMinutesField } from "@/components/work-minutes-field"
import { useFieldErrors } from "@/hooks/use-field-errors"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"

type Values = { note: string; minutes: number; finding?: string }

type Props = {
  findings: Finding[]
  /** The number of the finding that the work is about. */
  finding?: number
  onSubmit: (work: ClaimDetails) => Promise<void>
}

export function ClaimForm({ findings, finding, onSubmit }: Props) {
  const text = useText()
  const { submit, failure, pending } = useSubmit<Values>(
    ({ note, minutes, finding }) =>
      onSubmit({
        note: oneLine(note),
        minutes,
        finding: finding ? Number(finding) : undefined,
      })
  )
  const fieldErrors = useFieldErrors(failure, {
    invalid_claim_note: "note",
    invalid_claim_minutes: "minutes",
    finding_not_found: "finding",
  })
  return (
    <Form<Values>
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
        {findings.length > 0 && (
          <FindingField
            name="finding"
            label={text.workFinding}
            // Someone can close the chosen one while the dialog is open.
            findings={findings.filter(
              ({ number, status }) => status !== "closed" || number === finding
            )}
            defaultValue={finding}
          />
        )}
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
