import { cn } from "cn"
import { AtSignIcon } from "lucide-react"

import { useText } from "@/i18n/language"

type Props = { isRead: boolean; isMention: boolean }

/** Tells unread ones apart by a shape, and mentions by their sign. */
export function NotificationMark({ isRead, isMention }: Props) {
  const text = useText().notifications
  return (
    <span className="flex h-lh items-center justify-center">
      {isMention ? (
        <span
          className={cn(
            "flex size-5 items-center justify-center rounded-full",
            isRead ? "text-muted-foreground" : "bg-foreground text-background"
          )}
        >
          <AtSignIcon className="size-3.5" aria-hidden="true" />
        </span>
      ) : (
        !isRead && <span className="size-2 rounded-full bg-foreground" />
      )}
      {!isRead && <span className="sr-only">{text.unread}</span>}
    </span>
  )
}
