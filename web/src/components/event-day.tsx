import { type ReactNode, useId } from "react"

import { formatDay } from "@/i18n/format-date-time"
import { useLanguage } from "@/i18n/language"

type Props = {
  date: string
  /** Any time in the day. */
  at: string
  children: ReactNode
}

export function EventDay({ date, at, children }: Props) {
  const { language } = useLanguage()
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <h2 id={headingId} className="border-b pb-2 font-semibold">
        <time dateTime={date}>{formatDay(at, language)}</time>
      </h2>
      <ol className="divide-y border-b">{children}</ol>
    </section>
  )
}
