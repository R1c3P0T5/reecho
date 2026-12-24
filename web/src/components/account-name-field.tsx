import { FormField } from "@/components/form-field"
import { Input } from "@/components/ui/input"
import { useText } from "@/i18n/language"

export function AccountNameField({ hint }: { hint?: string }) {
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
        autoFocus
        aria-required
        className="h-9"
      />
    </FormField>
  )
}
