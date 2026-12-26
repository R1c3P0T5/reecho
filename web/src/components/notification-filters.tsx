import { type NotificationFilter, notificationFilters } from "@/api"
import { SegmentedChoice } from "@/components/segmented-choice"
import { useNotifications } from "@/hooks/use-notifications"
import { useText } from "@/i18n/language"

const choices = ["all", ...notificationFilters] as const

type Props = {
  shown?: NotificationFilter
  onShow: (filter?: NotificationFilter) => void
}

export function NotificationFilters({ shown, onShow }: Props) {
  const text = useText().notifications
  const { unread } = useNotifications()
  return (
    <div className="self-start">
      <SegmentedChoice
        label={text.filter}
        value={shown ?? "all"}
        choices={choices}
        labelOf={(choice) =>
          choice === "unread" && unread > 0
            ? `${text.filters.unread} ${unread}`
            : text.filters[choice]
        }
        onChange={(choice) => onShow(choice === "all" ? undefined : choice)}
      />
    </div>
  )
}
