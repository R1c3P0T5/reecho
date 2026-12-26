import { cn } from "cn"
import { useEffect, useRef } from "react"

import { type Challenge, type ChallengeState, challengeStates } from "@/api"
import { StateLabel, stateColor } from "@/components/state-label"
import { useText } from "@/i18n/language"

type Props = {
  shown: ChallengeState
  /** The state that a card is held over. */
  target?: ChallengeState
  /** Whether a card is being dragged, which each tab takes. */
  isCardHeld: boolean
  challenges: Challenge[]
  onShow: (state: ChallengeState) => void
}

/** Chooses the column on a phone. A dragged card passes below it and can be dropped on it. */
export function StateTabs({
  shown,
  target,
  isCardHeld,
  challenges,
  onShow,
}: Props) {
  const text = useText()
  const shownTab = useRef<HTMLButtonElement>(null)

  // biome-ignore lint/correctness/useExhaustiveDependencies: scrolls to another tab each time
  useEffect(() => {
    shownTab.current?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [shown])

  return (
    <nav
      aria-label={text.challengeStates}
      data-drag-scroll
      className="relative z-50 -mx-4 flex scroll-px-4 px-4 shrink-0 gap-1 bg-background overflow-x-auto md:hidden"
    >
      {challengeStates.map((state) => (
        <button
          key={state}
          ref={shown === state ? shownTab : undefined}
          type="button"
          data-drop-state={state}
          aria-current={shown === state}
          onClick={() => onShow(state)}
          className={cn(
            "flex h-10 shrink-0 items-center gap-1.5 rounded-md px-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[current=true]:bg-secondary",
            isCardHeld &&
              "outline outline-input outline-solid -outline-offset-1",
            target === state && [
              stateColor[state],
              "bg-current/14 outline outline-current -outline-offset-1",
            ]
          )}
        >
          <StateLabel state={state} />
          <span className="text-muted-foreground tabular-nums">
            {challenges.filter((challenge) => challenge.state === state).length}
          </span>
        </button>
      ))}
    </nav>
  )
}
