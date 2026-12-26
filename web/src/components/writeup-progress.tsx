import type { BoardChallenge } from "@/api"
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress"
import { useText } from "@/i18n/language"

/** How many of the solved challenges have a complete writeup. */
export function WriteupProgress({
  challenges,
}: {
  challenges: BoardChallenge[]
}) {
  const text = useText().writeup.list
  const solved = challenges.filter(({ state }) => state === "solved")
  if (solved.length === 0) return null
  const complete = solved.filter(({ writeup }) => writeup?.completed).length
  const count = `${complete} / ${solved.length}`
  return (
    <Progress
      value={complete}
      max={solved.length}
      getAriaValueText={() => count}
      className="max-w-80 items-baseline gap-y-2"
    >
      <ProgressLabel className="text-base">{text.completed}</ProgressLabel>
      <ProgressValue className="ml-0 text-base text-foreground">
        {() => count}
      </ProgressValue>
    </Progress>
  )
}
