import { Field } from "@base-ui/react/field"
import { useRef, useState } from "react"

import { FormField } from "@/components/form-field"
import { MemberCompletionList } from "@/components/member-completion-list"
import { ReferenceCompletionList } from "@/components/reference-completion-list"
import { Textarea } from "@/components/ui/textarea"
import { fieldCompletion } from "@/hooks/use-completion"
import { useMentionCompletion } from "@/hooks/use-mention-completion"
import { useReferenceCompletion } from "@/hooks/use-reference-completion"
import { submitOnEnter } from "@/submit-shortcut"

type Props = {
  label: string
  hint: string
  /** Asks for the note where it is required. */
  missing?: string
  defaultValue?: string
  onChange?: (note: string) => void
}

/** A line that the whole team reads. */
export function NoteField({
  label,
  hint,
  missing,
  defaultValue = "",
  onChange,
}: Props) {
  const textarea = useRef<HTMLTextAreaElement>(null)
  const [value, setValue] = useState(defaultValue)
  // Offers names only inside MentionableNames.
  const mentions = useMentionCompletion(textarea, value)
  // A note can link findings only.
  const references = useReferenceCompletion(textarea, value, [])
  const completion = fieldCompletion([mentions, references])
  return (
    <FormField
      name="note"
      label={label}
      hint={hint}
      validate={(note) => (String(note).trim() ? null : (missing ?? null))}
    >
      <Field.Control
        defaultValue={defaultValue}
        ref={textarea}
        onValueChange={(note) => {
          setValue(note)
          onChange?.(note)
        }}
        onKeyDown={(event) => {
          if (!completion.pressKey(event)) submitOnEnter(event)
        }}
        {...completion.props}
        aria-required={missing !== undefined}
        // Without field-sizing, rows sets the height.
        render={
          <Textarea rows={1} className="min-h-8 py-[5px] max-md:min-h-10" />
        }
      />
      <MemberCompletionList completion={mentions} />
      <ReferenceCompletionList completion={references} />
    </FormField>
  )
}

/** The server refuses line breaks. */
export const oneLine = (note: string) => note.trim().replace(/\s+/g, " ")
