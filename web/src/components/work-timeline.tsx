import { useCallback, useState } from "react"

import { type BoardCompetition, type Challenge, getClaimHistory } from "@/api"
import { activeClaims } from "@/claims"
import { nowOrEnd, phaseOf } from "@/competition-phase"
import { ClaimHistoryRows } from "@/components/claim-history-rows"
import { DashboardSection } from "@/components/dashboard-section"
import { RefreshFailure } from "@/components/refresh-failure"
import { TimeRange } from "@/components/time-range"
import { WhenLoaded } from "@/components/when-loaded"
import { useFrozenValue } from "@/hooks/use-frozen-value"
import { useLoaded } from "@/hooks/use-loaded"
import { useMemberNames } from "@/hooks/use-member-names"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"
import { serverNow } from "@/server-clock"

const hourMs = 3_600_000

type Props = { competition: BoardCompetition; challenges: Challenge[] }

/** Who worked on what, and who works now. */
export function WorkTimeline({ competition, challenges }: Props) {
  const text = useText()
  const now = useNow()
  const memberCount = useMemberNames().size
  const isOver = phaseOf(competition, now) === "over"
  /** Infinity for the whole competition. */
  const [hours, setHours] = useState(isOver ? Number.POSITIVE_INFINITY : 12)

  const { id, ends_at } = competition
  const load = useCallback(
    (hours: number) => {
      const end = nowOrEnd({ ends_at }, serverNow())
      return getClaimHistory(id, new Date(Math.max(0, end - hours * hourMs)))
    },
    [id, ends_at]
  )
  const { loaded, refresh, refreshFailure, retry } = useLoaded(load, hours)
  // Another range keeps the rows in place until its answer arrives.
  const settled = useFrozenValue(loaded, loaded.state === "loading")
  const shown = settled.state === "loaded" ? settled : loaded

  const actors = challenges
    .flatMap(({ claims }) => activeClaims(claims, now))
    .map(({ actor }) => actor)
  const workingMembers = new Set(
    actors.flatMap(({ user, agent }) => (agent ? [] : user.id))
  ).size
  const workingAgents = new Set(actors.flatMap(({ agent }) => agent?.id ?? []))
    .size
  const summary = [
    text.dashboard.workingMembers(workingMembers, memberCount),
    ...(workingAgents > 0 ? [text.dashboard.workingAgents(workingAgents)] : []),
  ].join(text.listSeparator)

  return (
    <DashboardSection
      title={text.dashboard.workTimeline}
      detail={!isOver && summary}
      controls={<TimeRange hours={hours} onChange={setHours} />}
    >
      {loaded.state === "loaded" && refreshFailure && (
        <RefreshFailure failure={refreshFailure} onRetry={refresh} />
      )}
      <WhenLoaded loaded={shown} onRetry={retry}>
        {(history) => (
          <ClaimHistoryRows
            competition={competition}
            challenges={challenges}
            history={history}
            hours={hours}
            onRefresh={refresh}
          />
        )}
      </WhenLoaded>
    </DashboardSection>
  )
}
