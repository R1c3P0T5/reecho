import type { BoardCompetition, Challenge, ClaimHistory } from "@/api"
import { changesBoard } from "@/board-events"
import { type ActorHistory, memberHistories } from "@/claim-history"
import { nowOrEnd } from "@/competition-phase"
import { MemberHistoryRows } from "@/components/member-history-rows"
import { ShowAllActors } from "@/components/show-all-actors"
import { TimeRows } from "@/components/time-rows"
import { useNow } from "@/hooks/use-now"
import { useShortenedMembers } from "@/hooks/use-shortened-members"
import { useMatchingTeamEvents } from "@/hooks/use-team-events"
import { useViewer } from "@/hooks/use-viewer"
import { timesOfClaim } from "@/timed-claim"

const maxRows = 10

type Props = {
  competition: BoardCompetition
  challenges: Challenge[]
  history: ClaimHistory
  /** How far back the rows go. */
  hours: number
  onRefresh: () => Promise<void>
}

/** The claims in a competition by member. */
export function ClaimHistoryRows({
  competition,
  challenges,
  history,
  hours,
  onRefresh,
}: Props) {
  // Every change by an actor moves the time of their last activity.
  useMatchingTeamEvents(
    competition.team,
    (event) =>
      changesBoard(event, competition.id) || event.type === "token_added",
    onRefresh,
    (seq) => history.cursor >= seq
  )
  const clock = useNow()
  const viewer = useViewer()
  const members = memberHistories(history, challenges)
  const claims = members
    .flatMap(({ clients, ...member }) => [member, ...clients])
    .flatMap(({ claims }) => claims.map(({ claim }) => claim))
  // The clock can lag behind work that just started.
  const now = Math.max(
    clock,
    ...claims.map(({ started_at }) => Date.parse(started_at))
  )
  const present = nowOrEnd(competition, now)
  const isNow = present === now
  const times = claims
    .map((claim) => timesOfClaim(claim, now))
    .flatMap(({ start, end }) => [start, end])
  const timesOfActor = ({ claims }: ActorHistory) =>
    claims.map(({ claim }) => timesOfClaim(claim, now))
  const { shown, toggle } = useShortenedMembers(
    members,
    maxRows,
    timesOfActor,
    timesOfActor,
    ({ id }) => id === viewer.id
  )

  return (
    <>
      <TimeRows hours={hours} times={times} present={present} isNow={isNow}>
        {shown.map(({ member, clients }) => (
          <MemberHistoryRows
            key={member.id}
            history={member}
            shownClients={clients}
            now={now}
            isOver={!isNow}
          />
        ))}
      </TimeRows>
      {toggle && <ShowAllActors {...toggle} />}
    </>
  )
}
