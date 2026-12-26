import { Radio } from "@base-ui/react/radio"
import { RadioGroup } from "@base-ui/react/radio-group"

import { useRevealedChoice } from "@/hooks/use-revealed-choice"

type Props<Value> = {
  /** Names the group. */
  label: string
  value: Value
  choices: readonly Value[]
  labelOf: (choice: Value) => string
  /** How many items the choice stands for, after its label. Undefined shows none. */
  countOf?: (choice: Value) => number | undefined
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
  countOf,
  langOf,
  onChange,
}: Props<Value>) {
  const scroller = useRevealedChoice(value)
  return (
    // Scrolls where the choices do not fit. The padding keeps the focus rings unclipped.
    <div
      ref={scroller}
      className="-m-0.5 max-w-[calc(100%+(--spacing(1)))] overflow-x-auto p-0.5"
    >
      <RadioGroup
        value={value}
        onValueChange={onChange}
        aria-label={label}
        className="flex w-max rounded-md border border-input"
      >
        {choices.map((choice) => {
          const count = countOf?.(choice)
          return (
            <Radio.Root
              key={choice}
              value={choice}
              lang={langOf?.(choice)}
              nativeButton
              render={<button type="button" />}
              className="h-7 cursor-default whitespace-nowrap border-input px-2.5 font-medium supporting-text outline-none not-first-of-type:border-l first-of-type:rounded-l-[5px] last-of-type:rounded-r-[5px] not-data-checked:hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring data-checked:bg-primary data-checked:text-primary-foreground"
            >
              {labelOf(choice)}
              {count !== undefined && (
                <span className="ml-0.5 tabular-nums"> {count}</span>
              )}
            </Radio.Root>
          )
        })}
      </RadioGroup>
    </div>
  )
}
