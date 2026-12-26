import type { BoardChallenge } from "@/api"
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress"
import { useText } from "@/i18n/language"

/** How many of the solved challenges have a writeup. */
export function WriteupProgress({
  challenges,
}: {
  challenges: BoardChallenge[]
}) {
  const text = useText().writeup.list
  const solved = challenges.filter(({ state }) => state === "solved")
  if (solved.length === 0) return null
  const written = solved.filter(({ writeup }) => writeup).length
  const count = `${written} / ${solved.length}`
  return (
    <Progress
      value={written}
      max={solved.length}
      getAriaValueText={() => count}
      className="max-w-80 items-baseline gap-y-2"
    >
      <ProgressLabel className="text-base">{text.written}</ProgressLabel>
      <ProgressValue className="ml-0 text-base text-foreground">
        {() => count}
      </ProgressValue>
    </Progress>
  )
}
