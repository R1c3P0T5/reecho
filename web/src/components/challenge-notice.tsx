import { XIcon } from "lucide-react"

import { NoticePortal } from "@/components/notice-stack"
import { Button } from "@/components/ui/button"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

type Props = {
  challengeName: string
  message: string
  onDismiss: () => void
}

/** Tells what went wrong with a challenge. */
export function ChallengeNotice({ challengeName, message, onDismiss }: Props) {
  const text = useText()
  return (
    <NoticePortal>
      <div
        role="alert"
        className="flex items-start gap-2 rounded-md border border-input bg-popover p-3 shadow-xl"
      >
        <div className="wrap-anywhere min-w-0 flex-1">
          <p className="font-medium">
            <UntrustedText>{challengeName}</UntrustedText>
          </p>
          <p>{message}</p>
        </div>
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
