import type { ReactNode } from "react"

/** Gives pages the same edges. A page fills them or lays itself out in page-main or page-split. */
export function PageContent({ children }: { children: ReactNode }) {
  return (
    <div className="flex w-full flex-col gap-8 p-4 pb-12 xl:mx-auto xl:max-w-page">
      {children}
    </div>
  )
}
