import type { ReactNode } from "react"

import { NoticePortal } from "@/components/notice-stack"

/** Announces its notices. It stays without one, as a screen reader announces only what enters a region it already knows. */
export function NoticeStatus({ children }: { children: ReactNode }) {
  return (
    <NoticePortal>
      <div role="status" className="empty:absolute">
        {children}
      </div>
    </NoticePortal>
  )
}
