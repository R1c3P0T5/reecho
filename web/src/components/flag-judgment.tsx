import type { Flag } from "@/api"
import { Byline } from "@/components/byline"
import { LinkedNote } from "@/components/linked-note"

type Props = { judgment: NonNullable<Flag["judgment"]> }

/** Who gave a flag its status, when and why. */
export function FlagJudgment({ judgment: { actor, at, note } }: Props) {
  return (
    <div>
      {note && (
        <p className="wrap-anywhere text-pretty">
          <LinkedNote>{note}</LinkedNote>
        </p>
      )}
      <Byline actor={actor} at={at} />
    </div>
  )
}
