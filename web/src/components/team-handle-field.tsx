import { FormField } from "@/components/form-field"
import { Input } from "@/components/ui/input"
import { useText } from "@/i18n/language"
import { isTeamHandle } from "@/team-handle"

type Props = {
  handle: string
  describeAddress: (handle: string) => string
  onChange: (handle: string) => void
}

export function TeamHandleField({ handle, describeAddress, onChange }: Props) {
  const text = useText()

  function validate(entered: unknown) {
    if (!entered) return text.teamHandleMissing
    return isTeamHandle(String(entered)) ? null : text.errors.invalid_handle
  }

  return (
    <FormField
      name="handle"
      label={text.teamHandle}
      hint={
        isTeamHandle(handle) ? describeAddress(handle) : text.teamHandleRule
      }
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
