import { SegmentedChoice } from "@/components/segmented-choice"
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
    <SegmentedChoice
      label={text.timeShown}
      value={hours}
      choices={choices}
      labelOf={(choice) =>
        Number.isFinite(choice) ? text.lastHours(choice) : text.wholeTime
      }
      onChange={onChange}
    />
  )
}
