import { Field } from "@base-ui/react/field"
import { Fieldset } from "@base-ui/react/fieldset"

import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { formatCountdown } from "@/i18n/format-duration"
import { useLanguage, useText } from "@/i18n/language"

const choices = [15, 30, 60, 120, 240]

export function WorkMinutesField({ name }: { name: string }) {
  const text = useText()
  const { language } = useLanguage()
  return (
    <Field.Root name={name}>
      <Fieldset.Root
        render={<RadioGroup defaultValue={30} className="gap-2" />}
      >
        <Fieldset.Legend className="font-medium">
          {text.workLength}
        </Fieldset.Legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2 max-md:gap-y-0">
          {choices.map((minutes) => (
            <Field.Item key={minutes}>
              <Field.Label
                render={<Label className="font-normal max-md:min-h-10" />}
              >
                <RadioGroupItem value={minutes} />
                {formatCountdown(minutes * 60_000, language)}
              </Field.Label>
            </Field.Item>
          ))}
        </div>
      </Fieldset.Root>
    </Field.Root>
  )
}
