import type { Challenge } from "@/api"
import { MoveFailure } from "@/components/move-failure"
import { StateNote } from "@/components/state-note"
import type { MoveOutcome } from "@/hooks/use-moves"

type Props = {
  moves: MoveOutcome
  elementToFocus: (challenge: Challenge) => HTMLElement | null
}

/** Asks for the note of a move, and tells why a move failed. */
export function MoveDialogs({ moves, elementToFocus }: Props) {
  const { question, answer, closeQuestion, failed, dismissFailure } = moves
  return (
    <>
      {question && (
        <StateNote
          state={question.to}
          currentState={question.challenge.state}
          challengeName={question.challenge.name}
          category={question.challenge.category}
          open={question.open}
          onClose={closeQuestion}
          onSubmit={answer}
          elementToFocus={() => elementToFocus(question.challenge)}
        />
      )}
      {failed && <MoveFailure {...failed} onDismiss={dismissFailure} />}
    </>
  )
}
