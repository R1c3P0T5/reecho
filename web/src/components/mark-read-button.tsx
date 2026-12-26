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
            // The ghost hover has the color of the hovered row.
            className="hover:bg-foreground/10 dark:hover:bg-foreground/10 max-md:size-10 max-md:justify-end max-md:pr-1.75 pointer-coarse:size-10 pointer-coarse:justify-end pointer-coarse:pr-1.75"
            aria-label={label}
            aria-describedby={describedBy}
            onClick={onMarkRead}
          />
        }
      >
        {/* A dot, which turns into the check where the button is pointed at. */}
        <span className="flex size-4 items-center justify-end">
          <span
            aria-hidden="true"
            className="size-2 rounded-full bg-foreground group-focus-within/row:hidden group-hover/row:hidden forced-colors:border-4 pointer-coarse:hidden"
          />
          <CheckIcon className="hidden group-focus-within/row:block group-hover/row:block pointer-coarse:block" />
        </span>
      </TooltipTrigger>
      {/* Not over the time above. */}
      <TooltipContent side="left">{label}</TooltipContent>
    </Tooltip>
  )
}
