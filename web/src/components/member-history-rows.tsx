import type {
  ActorHistory,
  ChallengeClaim,
  MemberHistory,
} from "@/claim-history"
import { categoryLook } from "@/claim-look"
import { MemberRows } from "@/components/member-rows"
import { IdleTime, MemberStatus } from "@/components/member-status"
import { cardHandleId } from "@/hooks/use-card-focus"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"
import { type TimedClaim, timesOfClaim } from "@/timed-claim"

type Props = {
  history: MemberHistory
  /** Those of the member that have a row. */
  shownClients: ActorHistory[]
  now: number
  isOver: boolean
}

/** The claims of a member and their clients, or the time since the last activity of each. */
export function MemberHistoryRows({
  history,
  shownClients,
  now,
  isOver,
}: Props) {
  const text = useText()
  const viewer = useViewer()

  function timedClaim({ claim, challenge }: ChallengeClaim): TimedClaim {
    const times = timesOfClaim(claim, now)
    const isOwn = claim.user === viewer.id && !claim.client
    return {
      ...times,
      claim,
      state: challenge.state,
      look: categoryLook(challenge.category),
      category: challenge.category,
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
  const workingClients = history.clients.filter(
    (client) => !isIdle(client)
  ).length

  return (
    <MemberRows
      userId={history.id}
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
      clientCount={history.clients.length}
      clients={shownClients.map((client) => ({
        id: client.id,
        name: client.name,
        claims: client.claims.map(timedClaim),
        note: isIdle(client) && (
          <IdleTime lastActivityAt={client.lastActivityAt} />
        ),
      }))}
    />
  )
}
