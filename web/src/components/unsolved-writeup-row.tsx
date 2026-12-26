import type { BoardChallenge } from "@/api"
import { StateLabel } from "@/components/state-label"
import { WriteupRow } from "@/components/writeup-row"

/** A challenge that nobody has solved: its state stands where a writer would. */
export function UnsolvedWriteupRow({
  challenge,
}: {
  challenge: BoardChallenge
}) {
  return (
    <WriteupRow challenge={challenge}>
      <StateLabel state={challenge.state} />
    </WriteupRow>
  )
}
