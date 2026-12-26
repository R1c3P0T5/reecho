import { Form } from "@base-ui/react/form"
import { useRef } from "react"
import { FailureMessage } from "@/components/failure-message"
import { FormActions } from "@/components/form-actions"
import { FormFields } from "@/components/form-fields"
import { NoteField, oneLine } from "@/components/note-field"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { MentionableNames } from "@/hooks/use-mention-completion"
import { useMentionable } from "@/hooks/use-mentionable"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"

type Props = {
  /** Of the challenge, whose members of that category are offered first after @. */
  category: string
  label: string
  /** Asks for the note where it is required. */
  missing?: string
  submitLabel: string
  onSubmit: (note: string) => Promise<void>
}

export function StateNoteForm({
  category,
  label,
  missing,
  submitLabel,
  onSubmit,
}: Props) {
  const text = useText()
  const mentionable = useMentionable(category)
  const entered = useRef("")
  useUnsavedInput(() => entered.current.trim() !== "")
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit<{
    note: string
  }>(({ note }) => onSubmit(oneLine(note)), {
    invalid_state_note: "note",
    too_many_mentions: "note",
    state_note_required: "note",
  })
  return (
    <Form<{ note: string }>
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <FormFields pending={pending}>
        <MentionableNames value={mentionable}>
          <NoteField
            label={label}
            hint={text.stateNote.hint}
            missing={missing}
            onChange={(note) => {
              entered.current = note
            }}
          />
        </MentionableNames>
      </FormFields>
      {formFailure && <FailureMessage failure={formFailure} />}
      <FormActions
        submitLabel={submitLabel}
        pendingLabel={text.moving}
        pending={pending}
      />
    </Form>
  )
}
