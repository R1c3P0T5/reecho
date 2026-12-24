import { useEffect, useRef } from "react"

import { type Challenge, type ChallengeState, challengeStates } from "@/api"
import { StateLabel } from "@/components/state-label"
import { useText } from "@/i18n/language"

type Props = {
  shown: ChallengeState
  challenges: Challenge[]
  onShow: (state: ChallengeState) => void
}

/** Chooses the column on a phone. */
export function StateTabs({ shown, challenges, onShow }: Props) {
  const text = useText()
  const shownTab = useRef<HTMLButtonElement>(null)

  // biome-ignore lint/correctness/useExhaustiveDependencies: scrolls to another tab each time
  useEffect(() => {
    shownTab.current?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [shown])

  return (
    <nav
      aria-label={text.challengeStates}
      className="-mx-4 flex scroll-px-4 px-4 shrink-0 gap-1 overflow-x-auto md:hidden"
    >
      {challengeStates.map((state) => (
        <button
          key={state}
          ref={shown === state ? shownTab : undefined}
          type="button"
          aria-current={shown === state}
          onClick={() => onShow(state)}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-md px-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[current=true]:bg-secondary"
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
