import { RefreshCwIcon } from "lucide-react"
import { useState, useSyncExternalStore } from "react"

import { NoticeCard } from "@/components/notice-card"
import { NoticePortal } from "@/components/notice-stack"
import { Button } from "@/components/ui/button"
import {
  dismissFrontendUpdate,
  hasFrontendUpdate,
  subscribeToFrontendUpdate,
} from "@/frontend-update"
import { useText } from "@/i18n/language"
import { hasUnsentInput } from "@/unsent-input"

/** Offers a reload once the server serves a newer frontend. */
export function FrontendUpdateNotice() {
  const hasUpdate = useSyncExternalStore(
    subscribeToFrontendUpdate,
    hasFrontendUpdate
  )
  return (
    <NoticePortal>
      {/* A screen reader announces only what enters a region it already knows. */}
      <div role="status" className="empty:absolute">
        {hasUpdate && <ReloadOffer />}
      </div>
    </NoticePortal>
  )
}

function ReloadOffer() {
  const text = useText()
  const [isRefused, setIsRefused] = useState(false)

  function reload() {
    if (hasUnsentInput()) setIsRefused(true)
    else location.reload()
  }

  return (
    <NoticeCard
      onDismiss={dismissFrontendUpdate}
      elementToFocus={() => document.querySelector<HTMLElement>("h1")}
    >
      <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p>{text.frontendUpdated}</p>
        <Button
          variant="outline"
          size="sm"
          className="border-input"
          onClick={reload}
        >
          <RefreshCwIcon data-icon="inline-start" />
          {text.reload}
        </Button>
      </div>
      {isRefused && (
        <p className="pt-2 text-muted-foreground">{text.reloadRefused}</p>
      )}
    </NoticeCard>
  )
}
