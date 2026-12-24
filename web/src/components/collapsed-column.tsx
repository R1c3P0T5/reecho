import { cn } from "cn"
import { ChevronsLeftRightIcon } from "lucide-react"

import type { Challenge, ChallengeState } from "@/api"
import { StateLabel, stateColor } from "@/components/state-label"
import { collapseButtonId } from "@/hooks/use-column-collapse"
import { useText } from "@/i18n/language"

type Props = {
  state: ChallengeState
  challenges: Challenge[]
  /** Whether a card is held over it. */
  isTarget: boolean
  onExpand: () => void
}

/** Stands for a column whose cards are hidden, and takes the focus in their place. */
export function CollapsedColumn({
  state,
  challenges,
  isTarget,
  onExpand,
}: Props) {
  const text = useText()
  return (
    <button
      id={collapseButtonId(state)}
      type="button"
      data-drop-state={state}
      data-card-ids={challenges.map(({ id }) => id).join(" ")}
      aria-label={text.expandColumn(text.states[state], challenges.length)}
      onClick={onExpand}
      className={cn(
        "flex w-10 shrink-0 snap-start flex-col items-center gap-2 border-l pt-2.5 text-muted-foreground outline-none first:border-l-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        isTarget
          ? [
              stateColor[state],
              "bg-current/14 outline outline-current -outline-offset-1",
            ]
          : "hover:bg-muted hover:text-foreground"
      )}
    >
      <ChevronsLeftRightIcon className="size-4 shrink-0" aria-hidden="true" />
      <span className="[writing-mode:vertical-rl]">
        <StateLabel state={state} />
      </span>
      <span className="tabular-nums">{challenges.length}</span>
    </button>
  )
}
