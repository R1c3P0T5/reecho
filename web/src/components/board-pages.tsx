import { Outlet } from "react-router"

import { WhenPageLoaded } from "@/components/when-page-loaded"
import { useCompetition } from "@/hooks/use-competition"

/** Holds the pages that show the board and go away with it. */
export function BoardPages() {
  const { board } = useCompetition()
  return (
    <WhenPageLoaded loaded={board.loaded} onRetry={board.retry}>
      {() => <Outlet />}
    </WhenPageLoaded>
  )
}
