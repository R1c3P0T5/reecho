import { formatDateTime } from "@/i18n/format-date-time"
import { useLanguage } from "@/i18n/language"

export function DateTime({ children }: { children: string }) {
  const { language } = useLanguage()
  return (
    <time dateTime={children} className="whitespace-nowrap tabular-nums">
      {formatDateTime(children, language)}
    </time>
  )
}
