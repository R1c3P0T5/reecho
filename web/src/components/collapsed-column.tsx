import { ChevronLeftIcon } from "lucide-react"

import type { ChallengeState } from "@/api"
import { useText } from "@/i18n/language"

type Props = {
  state: ChallengeState
  count: number
  onExpand: () => void
}

/** Stands for a column on wide screens. A phone reaches it by its tab. */
export function CollapsedColumn({ state, count, onExpand }: Props) {
  const text = useText()
  return (
    <button
      type="button"
      aria-label={text.expandColumn(text.states[state], count)}
      onClick={onExpand}
      className="flex w-10 shrink-0 flex-col items-center gap-2 border-l pt-2 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset max-md:hidden"
    >
      <ChevronLeftIcon className="size-4" aria-hidden="true" />
      <span className="flex gap-2 [writing-mode:vertical-rl]">
        {text.states[state]} <span className="tabular-nums">{count}</span>
      </span>
    </button>
  )
}
