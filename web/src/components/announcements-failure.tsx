import { CircleAlertIcon } from "lucide-react"

import type { AnnouncementsFailureReason } from "@/api"
import { useText } from "@/i18n/language"

type Props = { reason: AnnouncementsFailureReason }

/** Tells that a sync went on without the announcements. */
export function AnnouncementsFailure({ reason }: Props) {
  const { title, reasons } = useText().ctfd.announcementsFailure
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="flex gap-2 text-pretty font-medium">
        <CircleAlertIcon
          className="mt-0.5 size-4 shrink-0"
          aria-hidden="true"
        />
        {title}
      </p>
      <p className="text-pretty">{reasons[reason]}</p>
    </div>
  )
}
