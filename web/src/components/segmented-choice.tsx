import { Radio } from "@base-ui/react/radio"
import { RadioGroup } from "@base-ui/react/radio-group"

type Props<Value> = {
  /** Names the group. */
  label: string
  value: Value
  choices: readonly Value[]
  labelOf: (choice: Value) => string
  /** The language of a label that is not in the language of the page. */
  langOf?: (choice: Value) => string
  onChange: (value: Value) => void
}

/** One of a few choices, side by side. */
export function SegmentedChoice<Value extends string | number>({
  label,
  value,
  choices,
  labelOf,
  langOf,
  onChange,
}: Props<Value>) {
  return (
    <RadioGroup
      value={value}
      onValueChange={onChange}
      aria-label={label}
      className="flex rounded-md border border-input"
    >
      {choices.map((choice) => (
        <Radio.Root
          key={choice}
          value={choice}
          lang={langOf?.(choice)}
          nativeButton
          render={<button type="button" />}
          className="h-7 cursor-default border-input px-2.5 font-medium supporting-text outline-none not-first-of-type:border-l first-of-type:rounded-l-[5px] last-of-type:rounded-r-[5px] not-data-checked:hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring data-checked:bg-primary data-checked:text-primary-foreground"
        >
          {labelOf(choice)}
        </Radio.Root>
      ))}
    </RadioGroup>
  )
}
