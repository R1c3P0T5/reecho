import { Field } from "@base-ui/react/field"

import { FormField } from "@/components/form-field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group"
import { isDiscordName, readDiscordName } from "@/discord-name"
import { useText } from "@/i18n/language"

type Props = { value: string; onChange: (name: string) => void }

export function DiscordNameField({ value, onChange }: Props) {
  const text = useText()
  const name = readDiscordName(value)
  return (
    <FormField
      name="discord"
      label={text.profile.discord}
      validate={() =>
        name && !isDiscordName(name) ? text.errors.invalid_discord_name : null
      }
    >
      <InputGroup>
        <InputGroupAddon>
          <InputGroupText aria-hidden="true">@</InputGroupText>
        </InputGroupAddon>
        <Field.Control
          value={value}
          // The @ stands before the field already.
          onValueChange={(entered) => onChange(entered.replace(/^\s*@/, ""))}
          render={<InputGroupInput />}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
      </InputGroup>
    </FormField>
  )
}
