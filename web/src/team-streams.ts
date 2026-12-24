export type TeamEventType =
  | "team_changed"
  | "member_changed"
  | "invite_added"
  | "invite_deleted"
  | "competition_changed"
  | "challenge_added"
  | "challenge_updated"
  | "challenge_moved"
  | "challenge_deleted"
  | "assigned"
  | "unassigned"
  | "claimed"
  | "claim_renewed"
  | "claim_released"
  | "claim_expired"
  /** Stands for events that were not sent one by one. */
  | "reset"

/** `seq` is unset when the page may lack any event. */
export type TeamEvent = { type: TeamEventType; seq?: number }

export type TabReport = { teamIds: string[]; visible: boolean }

export type Tab = {
  teamIds: string[]
  notify: (teamId: string, event: TeamEvent) => void
  /** Visible now or a moment ago. */
  active: boolean
  hideTimer?: ReturnType<typeof setTimeout>
}

const hiddenBeforeCloseMs = 60_000
const firstRetryMs = 5_000
const lastRetryMs = 60_000

/** Keeps one stream for each team that the active tabs show, up to the limit. */
export class TeamStreams {
  readonly #limit: number
  /** The most recently used tab is last. */
  readonly #tabs = new Set<Tab>()
  readonly #closeStream = new Map<string, () => void>()
  /** Outlives a stream, so that the next one of the team continues there. */
  readonly #lastSeqs = new Map<string, string>()

  constructor(limit: number) {
    this.#limit = limit
  }

  addTab(notify: Tab["notify"]) {
    const tab: Tab = { teamIds: [], notify, active: false }
    this.#tabs.add(tab)
    return tab
  }

  removeTab(tab: Tab) {
    clearTimeout(tab.hideTimer)
    this.#tabs.delete(tab)
    this.#reconcileStreams()
  }

  update(tab: Tab, { teamIds, visible }: TabReport) {
    // The data of the tab may be older than the position of a stream that is already open.
    const late = teamIds.filter(
      (id) => !tab.teamIds.includes(id) && this.#closeStream.has(id)
    )
    tab.teamIds = teamIds
    clearTimeout(tab.hideTimer)
    if (visible) {
      tab.active = true
      this.#tabs.delete(tab)
      this.#tabs.add(tab)
    } else if (tab.active) {
      tab.hideTimer = setTimeout(() => {
        tab.active = false
        this.#reconcileStreams()
      }, hiddenBeforeCloseMs)
    }
    this.#reconcileStreams()

    const unstreamedTeamIds = teamIds.filter((id) => !this.#closeStream.has(id))
    for (const id of visible ? [...late, ...unstreamedTeamIds] : late) {
      tab.notify(id, { type: "reset" })
    }
  }

  #reconcileStreams() {
    const recentFirst = [...this.#tabs].filter((tab) => tab.active).reverse()
    const requestedTeamIds = new Set(recentFirst.flatMap((tab) => tab.teamIds))
    const streamedTeamIds = [...requestedTeamIds].slice(0, this.#limit)
    for (const [teamId, close] of this.#closeStream) {
      if (streamedTeamIds.includes(teamId)) continue
      close()
      this.#closeStream.delete(teamId)
    }
    for (const teamId of streamedTeamIds) {
      if (!this.#closeStream.has(teamId)) {
        this.#closeStream.set(teamId, this.#openStream(teamId))
      }
    }
  }

  #notifyTabs(teamId: string, event: TeamEvent) {
    for (const tab of this.#tabs) {
      if (tab.teamIds.includes(teamId)) tab.notify(teamId, event)
    }
  }

  #openStream(teamId: string) {
    let source: EventSource
    let retryMs = firstRetryMs
    let retryTimer: ReturnType<typeof setTimeout> | undefined

    const receive = (type: TeamEventType, seq: string) => {
      this.#lastSeqs.set(teamId, seq)
      this.#notifyTabs(teamId, { type, seq: Number(seq) })
    }
    const connect = () => {
      const since = this.#lastSeqs.get(teamId) ?? 0
      source = new EventSource(`/api/v1/teams/${teamId}/stream?since=${since}`)
      source.onopen = () => {
        retryMs = firstRetryMs
      }
      source.onmessage = ({ data, lastEventId }) =>
        receive(JSON.parse(data).type, lastEventId)
      source.addEventListener("reset", ({ lastEventId }) =>
        receive("reset", lastEventId)
      )
      source.onerror = () => {
        // The browser reconnects by itself, unless the answer was an error.
        if (source.readyState !== EventSource.CLOSED) return
        retryTimer = setTimeout(connect, retryMs)
        retryMs = Math.min(retryMs * 2, lastRetryMs)
        // An event source hides the status. The next request for the data shows it.
        this.#notifyTabs(teamId, { type: "reset" })
      }
    }

    connect()
    return () => {
      clearTimeout(retryTimer)
      source.close()
    }
  }
}
