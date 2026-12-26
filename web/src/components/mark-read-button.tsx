import { CheckIcon } from "lucide-react"
import { useRef } from "react"

import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useFocusAfterUnmount } from "@/hooks/use-focus-after-unmount"
import { useText } from "@/i18n/language"

type Props = {
  /** The ID of what names the notification. */
  describedBy: string
  onMarkRead: () => void
  /** Takes over the focus, because the button goes once the notification is read. */
  elementToFocus: () => HTMLElement | null
}

/** Marks one notification as read without opening it. */
export function MarkReadButton({
  describedBy,
  onMarkRead,
  elementToFocus,
}: Props) {
  const label = useText().notifications.markRead
  const button = useRef<HTMLButtonElement>(null)
  useFocusAfterUnmount(button, elementToFocus)
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            ref={button}
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            aria-describedby={describedBy}
            onClick={onMarkRead}
          />
        }
      >
        <CheckIcon />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
