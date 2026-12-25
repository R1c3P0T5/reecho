import { ChevronRightIcon } from "lucide-react"

import type { BoardCompetition, FullChallenge } from "@/api"
import { ChallengeTimeline } from "@/components/challenge-timeline"
import { useText } from "@/i18n/language"

type Props = { competition: BoardCompetition; challenge: FullChallenge }

/** When the work on a challenge happened, folded away once it is solved. */
export function ChallengeProgress({ competition, challenge }: Props) {
  const text = useText()
  if (challenge.claims.length === 0 && challenge.findings.length === 0) {
    return null
  }
  const timeline = (
    <ChallengeTimeline
      competition={competition}
      challenge={challenge}
      heading={
        challenge.state !== "solved" && (
          <span className="font-semibold">{text.timeline}</span>
        )
      }
    />
  )
  if (challenge.state !== "solved") return timeline
  return (
    <details className="group min-w-0">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon className="size-4 group-open:rotate-90" />
        {text.timeline}
      </summary>
      <div className="pt-2">{timeline}</div>
    </details>
  )
}
