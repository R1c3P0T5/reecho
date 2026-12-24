import { useParams } from "react-router"

import type { User } from "@/api"
import { CompetitionFrame } from "@/components/competition-frame"
import { Dashboard } from "@/components/dashboard"
import { useBoard } from "@/hooks/use-board"

type Props = { user: User; onLeave: () => void }

export function DashboardPage({ user, onLeave }: Props) {
  const { competition: id = "" } = useParams()
  const board = useBoard(id)
  return (
    <CompetitionFrame
      user={user}
      onLeave={onLeave}
      loaded={board.loaded}
      onRetry={board.retry}
    >
      {({ competition }) => (
        <Dashboard
          key={competition.id}
          competition={competition}
          board={board}
        />
      )}
    </CompetitionFrame>
  )
}
