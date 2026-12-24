import { Field } from "@base-ui/react/field"
import { Fieldset } from "@base-ui/react/fieldset"

import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

type Props<Value> = {
  name: string
  label: string
  options: { value: Value; label: string }[]
  defaultValue: Value
  onChange?: (value: Value) => void
}

export function RadioField<Value extends string | number>({
  name,
  label,
  options,
  defaultValue,
  onChange,
}: Props<Value>) {
  return (
    <Field.Root name={name} className="flex flex-col gap-2">
      <Fieldset.Root
        render={
          <RadioGroup
            defaultValue={defaultValue}
            onValueChange={(value) => onChange?.(value as Value)}
            className="gap-2"
          />
        }
      >
        <Fieldset.Legend className="font-medium">{label}</Fieldset.Legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {options.map(({ value, label }) => (
            <Field.Item key={value} className="min-w-0">
              <Field.Label
                render={
                  <Label className="wrap-anywhere font-normal max-md:min-h-10" />
                }
              >
                <RadioGroupItem value={value} />
                {label}
              </Field.Label>
            </Field.Item>
          ))}
        </div>
      </Fieldset.Root>
      <Field.Error className="text-destructive" />
    </Field.Root>
  )
}
