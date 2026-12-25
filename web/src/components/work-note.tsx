import { Form } from "@base-ui/react/form"
import { useRef } from "react"

import type { Challenge } from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { FormActions } from "@/components/form-actions"
import { FormFields } from "@/components/form-fields"
import { InPlaceForm } from "@/components/in-place-form"
import { NoteField, oneLine } from "@/components/note-field"
import { useClaimControl } from "@/hooks/use-claim-control"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"

type Props = {
  challenge: Challenge
  /** What the running work says now. */
  note?: string
  onClose: () => void
  elementToFocus: () => HTMLElement | null
}

/** Writes what the viewer's work is about, where the work is shown. */
export function WorkNote({ onClose, elementToFocus, ...form }: Props) {
  const text = useText()
  return (
    <InPlaceForm
      label={text.workNote}
      onClose={onClose}
      elementToFocus={elementToFocus}
      className="mt-2"
    >
      <WorkNoteForm {...form} onSaved={onClose} />
    </InPlaceForm>
  )
}

type FormProps = {
  challenge: Challenge
  note?: string
  onSaved: () => void
}

function WorkNoteForm({ challenge, note = "", onSaved }: FormProps) {
  const text = useText()
  const { writeNote } = useClaimControl()
  const original = useRef(note)
  const entered = useRef(note)
  useUnsavedInput(() => entered.current.trim() !== original.current)
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit<{
    note: string
  }>(
    async ({ note }) => {
      await writeNote(challenge, oneLine(note))
      onSaved()
    },
    { invalid_claim_note: "note" }
  )
  return (
    <Form<{ note: string }>
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <FormFields pending={pending}>
        <NoteField
          label={text.workNote}
          hint={text.workNoteHint}
          defaultValue={original.current}
          onChange={(written) => {
            entered.current = written
          }}
        />
      </FormFields>
      {formFailure && <FailureMessage failure={formFailure} />}
      <FormActions
        submitLabel={text.save}
        pendingLabel={text.saving}
        pending={pending}
      />
    </Form>
  )
}
