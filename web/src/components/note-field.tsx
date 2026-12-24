import { Field } from "@base-ui/react/field"

import { FormField } from "@/components/form-field"
import { Textarea } from "@/components/ui/textarea"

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
  return (
    <FormField
      name="note"
      label={label}
      hint={hint}
      validate={(note) => (String(note).trim() ? null : (missing ?? null))}
    >
      <Field.Control
        defaultValue={defaultValue}
        onValueChange={onChange}
        aria-required={missing !== undefined}
        render={<Textarea />}
      />
    </FormField>
  )
}

/** The server refuses line breaks. */
export const oneLine = (note: string) => note.trim().replace(/\s+/g, " ")
