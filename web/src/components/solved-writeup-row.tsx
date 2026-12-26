import type { BoardChallenge } from "@/api"
import { WriteupRow } from "@/components/writeup-row"
import { WriteupWriter } from "@/components/writeup-writer"
import { useCompetition } from "@/hooks/use-competition"

/** A solved challenge, whose writeup has a writer. */
export function SolvedWriteupRow({ challenge }: { challenge: BoardChallenge }) {
  const { board } = useCompetition()
  return (
    <WriteupRow challenge={challenge}>
      <WriteupWriter
        challengeName={challenge.name}
        writer={challenge.writeup_author}
        onName={(userId) => board.nameWriteupAuthor(challenge.id, userId)}
        onTake={(userId) => board.takeWriteup(challenge.id, userId)}
        onReset={() => board.resetWriteupAuthor(challenge.id)}
      />
    </WriteupRow>
  )
}
