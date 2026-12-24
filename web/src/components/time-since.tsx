import { useNow } from "@/hooks/use-now"
import { formatAge } from "@/i18n/format-duration"
import { useLanguage } from "@/i18n/language"

type Props = {
  time: string
  /** Puts the age into words. */
  phrase: (age: string) => string
}

export function TimeSince({ time, phrase }: Props) {
  const { language } = useLanguage()
  const age = useNow() - Date.parse(time)
  return (
    <time dateTime={time} className="tabular-nums">
      {phrase(formatAge(age, language))}
    </time>
  )
}
