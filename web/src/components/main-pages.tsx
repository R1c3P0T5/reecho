import { Outlet } from "react-router"

import { PageContent } from "@/components/page-content"

/** Holds the pages outside a competition. */
export function MainPages() {
  return (
    <PageContent>
      <Outlet />
    </PageContent>
  )
}
