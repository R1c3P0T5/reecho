import { FormField } from "@/components/form-field"
import { Input } from "@/components/ui/input"
import { useText } from "@/i18n/language"

type Props = {
  hint?: string
  /** The name that the entered one replaces. Password managers must not enter it again. */
  replacedName?: string
  autoFocus?: boolean
}

export function AccountNameField({ hint, replacedName, autoFocus }: Props) {
  const text = useText()

  function validate(name: unknown) {
    if (!name) return text.nameMissing
    return name === replacedName ? text.nameUnchanged : null
  }

  return (
    <FormField name="name" label={text.name} hint={hint} validate={validate}>
      <Input
        defaultValue={replacedName}
        autoComplete={replacedName ? "off" : "username"}
        autoCapitalize="none"
        spellCheck={false}
        autoFocus={autoFocus}
        aria-required
        className="h-9"
      />
    </FormField>
  )
}
