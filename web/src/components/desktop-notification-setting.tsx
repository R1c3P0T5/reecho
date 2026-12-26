import type { User } from "@/api"
import { SegmentedChoice } from "@/components/segmented-choice"
import { chooseDesktopNotifications } from "@/desktop-notifications"
import { useDesktopNotificationState } from "@/hooks/use-desktop-notification-state"
import { useText } from "@/i18n/language"

const choices = ["off", "on"] as const

/** A term and its description in the list of preferences. */
export function DesktopNotificationSetting({ userId }: { userId: User["id"] }) {
  const text = useText().desktopNotifications
  const state = useDesktopNotificationState(userId)
  return (
    <>
      <dt className="self-start pt-1 text-muted-foreground">{text.label}</dt>
      <dd className="flex flex-col items-start gap-1">
        {state === "on" || state === "off" ? (
          <SegmentedChoice
            label={text.label}
            value={state}
            choices={choices}
            labelOf={(choice) => text[choice]}
            onChange={(choice) => chooseDesktopNotifications(userId, choice)}
          />
        ) : (
          <p className="pt-1">{text.unavailable[state]}</p>
        )}
        <p className="supporting-text text-muted-foreground">{text.scope}</p>
      </dd>
    </>
  )
}
