import { XIcon } from "lucide-react"
import { type ReactNode, useRef } from "react"

import { NoticePortal } from "@/components/notice-stack"
import { Button } from "@/components/ui/button"
import { useFocusAfterUnmount } from "@/hooks/use-focus-after-unmount"
import { useText } from "@/i18n/language"

type Props = {
  /** Unset where another element announces it. */
  role?: "alert" | "status"
  onDismiss: () => void
  /** Takes over the focus when the notice goes away with it. */
  elementToFocus?: () => HTMLElement | null
  children: ReactNode
}

/** Stays at the bottom of the page until someone dismisses it. */
export function Notice({ role, onDismiss, elementToFocus, children }: Props) {
  const text = useText()
  const notice = useRef<HTMLDivElement>(null)
  useFocusAfterUnmount(notice, () => elementToFocus?.())
  return (
    <NoticePortal>
      <div
        ref={notice}
        role={role}
        className="flex items-start gap-2 rounded-md border border-input bg-popover p-3 shadow-xl"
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
    </NoticePortal>
  )
}
