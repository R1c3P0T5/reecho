import { XIcon } from "lucide-react"
import { type ReactNode, useRef } from "react"

import { Button } from "@/components/ui/button"
import { useFocusAfterUnmount } from "@/hooks/use-focus-after-unmount"
import { useText } from "@/i18n/language"

export type NoticeProps = {
  /** Unset where another element announces it. */
  role?: "alert" | "status"
  onDismiss: () => void
  /** Takes over the focus when the notice goes away with it. */
  elementToFocus?: () => HTMLElement | null | undefined
  children: ReactNode
}

/** Stays until someone dismisses it. */
export function NoticeCard({
  role,
  onDismiss,
  elementToFocus,
  children,
}: NoticeProps) {
  const text = useText()
  const card = useRef<HTMLDivElement>(null)
  useFocusAfterUnmount(card, () => elementToFocus?.())
  return (
    <div
      ref={card}
      role={role}
      className="flex items-start gap-2 rounded-md border floating-popover border-input p-3 shadow-xl"
    >
      <div className="wrap-anywhere min-w-0 flex-1">{children}</div>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={text.close}
        onClick={onDismiss}
      >
        <XIcon />
      </Button>
    </div>
  )
}
