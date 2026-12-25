import type {
  ActorHistory,
  ChallengeClaim,
  MemberHistory,
} from "@/claim-history"
import { MemberRows } from "@/components/member-rows"
import { IdleTime, MemberStatus } from "@/components/member-status"
import { cardHandleId } from "@/hooks/use-card-focus"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"
import { type TimedClaim, timesOfClaim } from "@/timed-claim"

type Props = { history: MemberHistory; now: number; isOver: boolean }

/** The claims of a member and their agents, or the time since the last activity of each. */
export function MemberHistoryRows({ history, now, isOver }: Props) {
  const text = useText()
  const viewer = useViewer()

  function timedClaim({ claim, challenge }: ChallengeClaim): TimedClaim {
    const times = timesOfClaim(claim, now)
    const isOwn = claim.user === viewer.id && !claim.agent
    return {
      ...times,
      claim,
      state: challenge.state,
      title: challenge.name,
      details: [
        claim.note,
        claim.end_reason ? text.dashboard.endReasons[claim.end_reason] : "",
        claim.result && text.resultWas(claim.result),
      ],
      to: `/challenges/${challenge.id}`,
      // The focus comes here after the user started this work.
      elementId:
        isOwn && times.isRunning ? cardHandleId(challenge.id) : undefined,
    }
  }
  const isIdle = ({ claims }: ActorHistory) =>
    !isOver && !claims.some(({ claim }) => timesOfClaim(claim, now).isRunning)
  const workingClients = history.agents.filter((agent) => !isIdle(agent)).length

  return (
    <MemberRows
      name={history.name}
      claims={history.claims.map(timedClaim)}
      note={
        isIdle(history) && (
          <MemberStatus
            memberId={history.id}
            lastActivityAt={history.lastActivityAt}
            workingClients={workingClients}
          />
        )
      }
      agents={history.agents.map((agent) => ({
        id: agent.id,
        name: agent.name,
        claims: agent.claims.map(timedClaim),
        note: isIdle(agent) && (
          <IdleTime lastActivityAt={agent.lastActivityAt} />
        ),
      }))}
    />
  )
}
