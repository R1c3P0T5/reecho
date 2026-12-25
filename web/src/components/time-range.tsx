import { Radio } from "@base-ui/react/radio"
import { RadioGroup } from "@base-ui/react/radio-group"

import { useText } from "@/i18n/language"

const choices = [6, 12, 24, Number.POSITIVE_INFINITY]

type Props = {
  /** Infinity for the whole time. */
  hours: number
  onChange: (hours: number) => void
}

export function TimeRange({ hours, onChange }: Props) {
  const text = useText().timeRows
  return (
    <RadioGroup
      value={hours}
      onValueChange={onChange}
      aria-label={text.timeShown}
      className="flex rounded-md border border-input"
    >
      {choices.map((choice) => (
        <Radio.Root
          key={choice}
          value={choice}
          nativeButton
          render={<button type="button" />}
          className="h-7 cursor-default border-input px-2.5 font-medium text-[13px] outline-none not-first-of-type:border-l first-of-type:rounded-l-[5px] last-of-type:rounded-r-[5px] not-data-checked:hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring data-checked:bg-primary data-checked:text-primary-foreground"
        >
          {Number.isFinite(choice) ? text.lastHours(choice) : text.wholeTime}
        </Radio.Root>
      ))}
    </RadioGroup>
  )
}
