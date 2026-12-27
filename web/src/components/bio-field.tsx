import { Field } from "@base-ui/react/field"

import { maxBioCharacters } from "@/api"
import { FormField } from "@/components/form-field"
import { Textarea } from "@/components/ui/textarea"
import { useText } from "@/i18n/language"
import { submitOnEnter } from "@/submit-shortcut"

const graphemes = new Intl.Segmenter()

type Props = { value: string; onChange: (bio: string) => void }

/** One line that wraps, counted in the characters that a reader sees. */
export function BioField({ value, onChange }: Props) {
  const text = useText()
  const count = [...graphemes.segment(value.trim())].length
  return (
    <FormField
      name="bio"
      label={text.profile.bio}
      hint={`${count} / ${maxBioCharacters}`}
      validate={() =>
        count > maxBioCharacters ? text.errors.invalid_bio : null
      }
    >
      <Field.Control
        value={value}
        onValueChange={(bio) => onChange(bio.replace(/[\r\n]+/g, " "))}
        onKeyDown={submitOnEnter}
        render={<Textarea rows={2} />}
      />
    </FormField>
  )
}
