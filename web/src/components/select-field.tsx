import { FormField } from "@/components/form-field"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { UntrustedText } from "@/components/untrusted-text"
import { visibleText } from "@/visible-text"

type Props<Value> = {
  name: string
  label: string
  options: { value: Value; label: string }[]
  value: Value
  onChange: (value: Value) => void
}

export function SelectField<Value extends string | null>({
  name,
  label,
  options,
  value,
  onChange,
}: Props<Value>) {
  return (
    <FormField name={name} label={label}>
      <Select
        items={options.map(({ value, label }) => ({
          value,
          label: visibleText(label),
        }))}
        value={value}
        onValueChange={(chosen) => onChange(chosen as Value)}
      >
        <SelectTrigger className="w-full data-placeholder:text-foreground data-[size=default]:h-9 max-md:data-[size=default]:h-10">
          <SelectValue className="min-w-0" />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          <SelectGroup>
            {options.map(({ value, label }) => (
              <SelectItem
                key={value}
                value={value}
                className="wrap-anywhere max-md:min-h-10 *:whitespace-normal"
              >
                <UntrustedText>{label}</UntrustedText>
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </FormField>
  )
}
