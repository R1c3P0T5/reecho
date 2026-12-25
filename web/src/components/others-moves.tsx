import { Component } from "react"

import type { BoardChallenge, ChallengeState, EventActor } from "@/api"
import { OtherMove } from "@/components/other-move"
import { findCard, isInView } from "@/hooks/use-card-landing"
import { onTeamEvent } from "@/team-events"
import type { TeamEvent, TeamEventType } from "@/team-streams"

const moveEvents: readonly TeamEventType[] = [
  "challenge_moved",
  "claimed",
  "claim_released",
]

type Props = {
  teamId: string
  /** The position of the last event that the challenges cover. */
  cursor: number
  challenges: BoardChallenge[]
  /** The card that is being dragged, whose change the drop handles. */
  heldId?: string
}

type Move = {
  challengeId: string
  state: ChallengeState
  actor: EventActor
  seq: number
  /** Unset when the card was out of view. */
  from?: DOMRect
}

/** A class, because only getSnapshotBeforeUpdate still sees a card at its old place. */
export class OthersMoves extends Component<Props, { moves: Move[] }> {
  state: { moves: Move[] } = { moves: [] }
  /** The last event of each challenge that can have moved its card. */
  #events = new Map<string, { seq: number; actor: EventActor }>()
  #unsubscribe?: () => void

  componentDidMount() {
    this.#unsubscribe = onTeamEvent(this.props.teamId, this.#note)
  }

  componentWillUnmount() {
    this.#unsubscribe?.()
  }

  #note = ({ type, seq, challenge, actor }: TeamEvent) => {
    if (seq && challenge && actor && moveEvents.includes(type)) {
      this.#events.set(challenge, { seq, actor })
    }
  }

  getSnapshotBeforeUpdate(previous: Props): Move[] {
    const { cursor, challenges, heldId } = this.props
    // A move of this tab is on the board already, so the data that covers its event changes no column.
    if (cursor <= previous.cursor) return []
    const states = new Map(previous.challenges.map((c) => [c.id, c.state]))
    return challenges.flatMap(({ id, state }) => {
      if (id === heldId || !states.has(id) || states.get(id) === state)
        return []
      const event = this.#events.get(id)
      if (!event || event.seq <= previous.cursor || event.seq > cursor)
        return []
      const card = findCard(id)
      const from =
        card && isInView(card) ? card.getBoundingClientRect() : undefined
      return [{ challengeId: id, state, ...event, from }]
    })
  }

  componentDidUpdate(_: Props, __: unknown, added: Move[]) {
    const { challenges, heldId } = this.props
    const states = new Map(challenges.map((c) => [c.id, c.state]))
    const replaced = new Set(added.map(({ challengeId }) => challengeId))
    const kept = this.state.moves.filter(
      ({ challengeId, state }) =>
        challengeId !== heldId &&
        !replaced.has(challengeId) &&
        states.get(challengeId) === state
    )
    if (added.length > 0 || kept.length < this.state.moves.length) {
      this.setState({ moves: [...kept, ...added] })
    }
  }

  #remove = (done: Move) =>
    this.setState(({ moves }) => ({
      moves: moves.filter((each) => each !== done),
    }))

  render() {
    return this.state.moves.map((move) => (
      <OtherMove
        key={`${move.challengeId} ${move.seq}`}
        challengeId={move.challengeId}
        actor={move.actor}
        from={move.from}
        onDone={() => this.#remove(move)}
      />
    ))
  }
}
