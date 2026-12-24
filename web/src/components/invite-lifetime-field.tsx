import { Field } from "@base-ui/react/field"
import { Fieldset } from "@base-ui/react/fieldset"

import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { useText } from "@/i18n/language"

const lifetimes = [1, 7, 14]

export function InviteLifetimeField({ name }: { name: string }) {
  const text = useText()
  return (
    <Field.Root name={name}>
      <Fieldset.Root render={<RadioGroup defaultValue={7} className="gap-2" />}>
        <Fieldset.Legend className="font-medium">
          {text.inviteLifetime}
        </Fieldset.Legend>
        <div className="flex gap-6">
          {lifetimes.map((days) => (
            <Field.Item key={days}>
              <Field.Label
                render={<Label className="font-normal max-md:min-h-10" />}
              >
                <RadioGroupItem value={days} />
                {text.days(days)}
              </Field.Label>
            </Field.Item>
          ))}
        </div>
      </Fieldset.Root>
    </Field.Root>
  )
}
