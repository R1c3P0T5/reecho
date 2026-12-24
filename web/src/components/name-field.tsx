import { FormField } from "@/components/form-field"
import { Input } from "@/components/ui/input"

type Props = {
  label: string
  missing: string
  defaultValue?: string
  onChange?: (name: string) => void
}

/** Names a team or a competition. */
export function NameField({ label, missing, defaultValue, onChange }: Props) {
  return (
    <FormField
      name="name"
      label={label}
      validate={(name) => (String(name).trim() ? null : missing)}
    >
      <Input
        defaultValue={defaultValue}
        onChange={(event) => onChange?.(event.target.value)}
        autoComplete="off"
        aria-required
        className="h-9"
      />
    </FormField>
  )
}
