import { XIcon } from "lucide-react"
import type { ReactNode } from "react"

import { NoticePortal } from "@/components/notice-stack"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = {
  role: "alert" | "status"
  onDismiss: () => void
  children: ReactNode
}

/** Stays at the bottom of the page until someone dismisses it. */
export function Notice({ role, onDismiss, children }: Props) {
  const text = useText()
  return (
    <NoticePortal>
      <div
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
