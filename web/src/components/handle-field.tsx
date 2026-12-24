import { FormField } from "@/components/form-field"
import { Input } from "@/components/ui/input"
import { isHandle } from "@/handle"
import { useText } from "@/i18n/language"

type Props = {
  handle: string
  hint: string
  onChange: (handle: string) => void
}

export function HandleField({ handle, hint, onChange }: Props) {
  const text = useText()

  function validate(entered: unknown) {
    if (!entered) return text.handleMissing
    return isHandle(String(entered)) ? null : text.errors.invalid_handle
  }

  return (
    <FormField
      name="handle"
      label={text.handle}
      hint={hint}
      validate={validate}
    >
      <Input
        value={handle}
        onChange={(event) => onChange(event.target.value)}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        aria-required
        className="h-9"
      />
    </FormField>
  )
}
