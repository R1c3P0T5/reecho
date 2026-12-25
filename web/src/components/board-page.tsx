import { useParams } from "react-router"

import type { User } from "@/api"
import { Board } from "@/components/board"
import { CompetitionFrame } from "@/components/competition-frame"
import { useBoard } from "@/hooks/use-board"

type Props = { user: User; onLeave: () => void }

export function BoardPage({ user, onLeave }: Props) {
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
        <Board key={competition.id} competition={competition} board={board} />
      )}
    </CompetitionFrame>
  )
}
