import { Form } from "@base-ui/react/form"
import { useRef } from "react"

import type { CloseReason, Finding, VerdictDetails } from "@/api"
import { CloseReasonFields } from "@/components/close-reason-fields"
import { FailureMessage } from "@/components/failure-message"
import { FormActions } from "@/components/form-actions"
import { FormFields } from "@/components/form-fields"
import { NoteField, oneLine } from "@/components/note-field"
import { useDraft } from "@/hooks/use-draft"
import { useFindingControl } from "@/hooks/use-finding-control"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { enteredFields, useLateReport } from "@/hooks/use-late-failure"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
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
  // Cancel asks first, and discarding forgets the note.
  useUnsavedInput(() => enteredNote.current.trim() !== "", draft.forget)
  const { label, missing, action } = text.judgements[judgement]
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit<Values>(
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
    },
    {
      invalid_verdict_note: "note",
      verdict_note_required: "note",
      invalid_duplicate: "duplicate_of",
    }
  )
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
      {formFailure &&
        (formFailure.code === "version_conflict" ? (
          <p role="alert" className="text-destructive">
            {text.findingChanged}
          </p>
        ) : (
          <FailureMessage failure={formFailure} />
        ))}
      <FormActions
        submitLabel={action}
        pendingLabel={text.saving}
        pending={pending}
      />
    </Form>
  )
}
