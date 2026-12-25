import { Form } from "@base-ui/react/form"
import { useRef } from "react"

import type { CloseReason, Finding, VerdictDetails } from "@/api"
import { CloseReasonFields } from "@/components/close-reason-fields"
import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { FormFields } from "@/components/form-fields"
import { NoteField, oneLine } from "@/components/note-field"
import { useDraft } from "@/hooks/use-draft"
import { useFieldErrors } from "@/hooks/use-field-errors"
import { useFindingControl } from "@/hooks/use-finding-control"
import { enteredFields, useLateReport } from "@/hooks/use-late-failure"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"
import { type Judgement, statusAfter } from "@/judgements"

type Values = {
  note: string
  reason?: CloseReason
  duplicate_of?: string
}

type Props = {
  /** Names the decision, for the draft of its note. */
  subject: string
  judgement: Judgement
  finding: Finding
  /** The findings that this one can be a duplicate of. */
  originals: Finding[]
  onSubmit: (verdict: VerdictDetails) => Promise<void>
}

export function VerdictForm({
  subject,
  finding,
  judgement,
  originals,
  onSubmit,
}: Props) {
  const text = useText()
  const draft = useDraft<{ note: string }>(subject)
  const enteredNote = useRef(draft.initial.note ?? "")
  const { challenge } = useFindingControl()
  const reportLate = useLateReport(challenge, (text) =>
    enteredNote.current.trim()
      ? text.noteKept(
          text.quoted(text.judgements[judgement].title(`#${finding.number}`))
        )
      : undefined
  )
  const { label, missing, action } = text.judgements[judgement]
  const { submit, failure, pending } = useSubmit<Values>(
    async ({ note, reason, duplicate_of }) => {
      await reportLate(
        onSubmit({
          status: statusAfter[judgement],
          reason,
          duplicate_of: duplicate_of ? Number(duplicate_of) : undefined,
          note: oneLine(note),
        }),
        (text) =>
          enteredFields([
            [text.closeReason, reason && text.closeReasons[reason]],
            [text.original, duplicate_of && `#${duplicate_of}`],
            [text.judgements[judgement].label, note],
          ])
      )
      draft.forget()
    }
  )
  const fieldErrors = useFieldErrors(failure, {
    invalid_verdict_note: "note",
    verdict_note_required: "note",
    invalid_duplicate: "duplicate_of",
  })
  return (
    <Form<Values>
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <FormFields pending={pending}>
        {judgement === "close" && <CloseReasonFields originals={originals} />}
        <NoteField
          label={label}
          hint={text.stateNote.hint}
          missing={missing}
          defaultValue={draft.initial.note}
          onChange={(note) => {
            enteredNote.current = note
            draft.keep({ note })
          }}
        />
      </FormFields>
      {failure &&
        !fieldErrors &&
        !pending &&
        (failure.code === "version_conflict" ? (
          <p role="alert" className="text-destructive">
            {text.findingChanged}
          </p>
        ) : (
          <FailureMessage failure={failure} />
        ))}
      <DialogActions
        submitLabel={action}
        pendingLabel={text.saving}
        pending={pending}
      />
    </Form>
  )
}
