import { FormField } from "@/components/form-field"
import { Input } from "@/components/ui/input"
import { useText } from "@/i18n/language"

type Props = { hint?: string; autoFocus?: boolean }

export function AccountNameField({ hint, autoFocus }: Props) {
  const text = useText()
  return (
    <FormField
      name="name"
      label={text.name}
      hint={hint}
      validate={(name) => (name ? null : text.nameMissing)}
    >
      <Input
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        autoFocus={autoFocus}
        aria-required
        className="h-9"
      />
    </FormField>
  )
}
