import type { ReactNode } from "react"

import { itemId } from "@/hooks/use-item-to-focus"
import { formatTimeOfDay } from "@/i18n/format-date-time"
import { useLanguage } from "@/i18n/language"

type Props = {
  id: number
  at: string
  /** What happened, in one sentence. */
  children: ReactNode
  detail?: ReactNode
}

export function EventItem({ id, at, children, detail }: Props) {
  const { language } = useLanguage()
  return (
    <li
      id={itemId("event", String(id))}
      tabIndex={-1}
      className="grid grid-cols-[4rem_minmax(0,1fr)] gap-x-4 gap-y-0.5 py-2 outline-none sm:grid-cols-[4rem_minmax(0,1fr)_auto]"
    >
      <time dateTime={at} className="text-muted-foreground tabular-nums">
        {formatTimeOfDay(at, language)}
      </time>
      <p className="wrap-anywhere">{children}</p>
      {detail && (
        <p className="wrap-anywhere col-start-2 text-muted-foreground tabular-nums sm:col-start-3">
          {detail}
        </p>
      )}
    </li>
  )
}
