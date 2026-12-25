import { useState } from "react"

import type { BoardCompetition, FullChallenge } from "@/api"
import { ChallengeTimeline } from "@/components/challenge-timeline"
import { FindingMap } from "@/components/finding-map"
import { SegmentedChoice } from "@/components/segmented-choice"
import { useText } from "@/i18n/language"
import { storeChoice, storedChoice } from "@/stored-choice"

const views = ["timeline", "map"] as const
type View = (typeof views)[number]

const key = "challenge-progress"

type Props = { competition: BoardCompetition; challenge: FullChallenge }

/** How the work on a challenge went: over time, or from finding to finding. */
export function ChallengeProgress({ competition, challenge }: Props) {
  const text = useText()
  const [view, setView] = useState<View>(
    () => storedChoice(key, views) ?? "timeline"
  )
  if (challenge.claims.length === 0 && challenge.findings.length === 0) {
    return null
  }

  function show(next: View) {
    setView(next)
    storeChoice(key, next)
  }

  const viewChoice = (
    <SegmentedChoice
      label={text.findingMap.view}
      value={view}
      choices={views}
      labelOf={(each) =>
        each === "map" ? text.findingMap.name : text.timeline
      }
      onChange={show}
    />
  )
  return view === "map" ? (
    <FindingMap challenge={challenge} viewChoice={viewChoice} />
  ) : (
    <ChallengeTimeline
      competition={competition}
      challenge={challenge}
      viewChoice={viewChoice}
    />
  )
}
