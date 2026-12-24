import { useNow } from "@/hooks/use-now"
import { useTimeScale } from "@/hooks/use-time-scale"
import { formatClock, formatPastClock, formatTick } from "@/i18n/format-tick"
import { useLanguage, useText } from "@/i18n/language"

/** Half the width of the longest label. */
const labelSpace = 52

export function TimeAxis({ isNow }: { isNow: boolean }) {
  const text = useText().timeRows
  const { language } = useLanguage()
  const { x, present, width, ticks } = useTimeScale()
  const now = useNow()
  return (
    <div
      aria-hidden="true"
      className="relative h-6 text-muted-foreground text-xs tabular-nums leading-6"
    >
      {ticks
        .filter(
          (time) =>
            Math.abs(x(time) - x(present)) > labelSpace + 20 &&
            x(time) > 20 &&
            x(time) < width - 20
        )
        .map((time) => (
          <span
            key={time}
            className="absolute -translate-x-1/2 whitespace-nowrap"
            style={{ left: x(time) }}
          >
            {formatTick(time, language)}
          </span>
        ))}
      <span
        className="absolute -translate-x-1/2 whitespace-nowrap font-medium text-foreground"
        style={{ left: Math.max(labelSpace, x(present)) }}
      >
        {isNow
          ? text.now(formatClock(present, language))
          : text.end(formatPastClock(present, now, language))}
      </span>
    </div>
  )
}
