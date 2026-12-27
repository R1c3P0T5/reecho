import type { EventActor } from "@/api"

export type TeamEventType =
  | "team_changed"
  | "member_changed"
  | "member_password_reset"
  | "member_profile_changed"
  | "invite_added"
  | "invite_deleted"
  | "competition_changed"
  | "token_added"
  | "platform_connection_changed"
  | "platform_sync_requested"
  | "platform_account_changed"
  | "solvers_changed"
  | "points_changed"
  | "challenges_imported"
  | "announcements_imported"
  | "challenge_added"
  | "challenge_updated"
  | "challenge_moved"
  | "challenge_deleted"
  | "challenge_linked"
  | "challenge_unlinked"
  | "assigned"
  | "unassigned"
  | "claimed"
  | "claim_renewed"
  | "claim_released"
  | "claim_expired"
  | "token_revoked"
  | "finding_added"
  | "finding_edited"
  | "finding_judged"
  | "verdict_undone"
  | "commented"
  | "flag_added"
  | "flag_judged"
  | "attachment_added"
  | "attachment_deleted"
  | "attachment_restored"
  | "attachment_purged"
  | "writeup_updated"
  | "writeup_author_changed"
  | "writeup_completed"
  | "writeup_reopened"
  | "announcement_added"
  | "announcement_edited"
  | "announcement_deleted"
  /** Stands for events that were not sent one by one. */
  | "reset"
  /** Tells the position of a stream, which holds no earlier event. */
  | "opened"

export type TeamEvent = {
  type: TeamEventType
  /** Unset when the page may lack any event. */
  seq?: number
  /** The ID of the competition that the event is about. */
  competition?: string | null
  /** The ID of the challenge that the event is about. */
  challenge?: string | null
  actor?: EventActor
  /** The number of the notification that the user got for the event. */
  notification?: number
}

export type TabReport = {
  teamIds: string[]
  visible: boolean
  /** Asks for the streams also while the tab is hidden, for what becomes a notification. */
  keepsStreams: boolean
}

export type Tab = {
  teamIds: string[]
  notify: (teamId: string, event: TeamEvent) => void
  /** Visible now or a moment ago. */
  active: boolean
  keepsStreams: boolean
  /** Whether events were held back, which the tab has to make up for. */
  missedEvents: boolean
  hideTimer?: ReturnType<typeof setTimeout>
}

const hiddenBeforeCloseMs = 60_000
const firstRetryMs = 5_000
const lastRetryMs = 60_000
const pollMs = 60_000

/** The server answers a position that is ahead of its log with the end of the log. */
const endOfLog = Number.MAX_SAFE_INTEGER

/** Keeps one stream for each team that the active or keeping tabs show, up to the limit. */
export class TeamStreams {
  #limit: number
  /** The most recently used tab is last. */
  readonly #tabs = new Set<Tab>()
  readonly #closeStream = new Map<string, () => void>()
  /** Outlives a stream, so that the next one of the team continues there. */
  readonly #lastSeqs = new Map<string, string>()

  constructor(limit: number) {
    this.#limit = limit
    setInterval(() => this.#poll(), pollMs)
  }

  addTab(notify: Tab["notify"]) {
    const tab: Tab = {
      teamIds: [],
      notify,
      active: false,
      keepsStreams: false,
      missedEvents: false,
    }
    this.#tabs.add(tab)
    return tab
  }

  removeTab(tab: Tab) {
    clearTimeout(tab.hideTimer)
    this.#tabs.delete(tab)
    this.#reconcileStreams()
  }

  update(tab: Tab, { teamIds, visible, keepsStreams }: TabReport) {
    // A stream tells its position only once, which may have been before.
    const added = teamIds.filter((id) => !tab.teamIds.includes(id))
    const wasActive = tab.active
    tab.teamIds = teamIds
    tab.keepsStreams = keepsStreams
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

    for (const id of added) {
      const seq = this.#lastSeqs.get(id)
      if (seq) tab.notify(id, { type: "opened", seq: Number(seq) })
    }
    if (visible && tab.missedEvents) {
      tab.missedEvents = false
      for (const id of teamIds) tab.notify(id, { type: "reset" })
    }
    // The poll covers the others.
    if (visible) this.#resetUnstreamed(tab, wasActive ? added : teamIds)
  }

  setLimit(limit: number) {
    this.#limit = limit
    this.#reconcileStreams()
  }

  /** The teams without a stream would go stale without a sign. */
  #poll() {
    for (const tab of this.#tabs) {
      if (tab.active) this.#resetUnstreamed(tab, tab.teamIds)
    }
  }

  #resetUnstreamed(tab: Tab, teamIds: string[]) {
    for (const id of teamIds) {
      if (!this.#closeStream.has(id)) tab.notify(id, { type: "reset" })
    }
  }

  #reconcileStreams() {
    const recentFirst = [...this.#tabs]
      .filter((tab) => tab.active || tab.keepsStreams)
      .reverse()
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
      if (!tab.teamIds.includes(teamId)) continue
      // A hidden tab that only keeps the streams does not reload its page on every event.
      const holdsBack =
        !tab.active &&
        tab.keepsStreams &&
        event.type !== "reset" &&
        event.notification === undefined
      if (holdsBack) tab.missedEvents = true
      else tab.notify(teamId, event)
    }
  }

  #openStream(teamId: string) {
    let source: EventSource
    let retryMs = firstRetryMs
    let retryTimer: ReturnType<typeof setTimeout> | undefined

    const receive = (event: TeamEvent, seq: string) => {
      this.#lastSeqs.set(teamId, seq)
      this.#notifyTabs(teamId, { ...event, seq: Number(seq) })
    }
    const connect = () => {
      const since = this.#lastSeqs.get(teamId) ?? endOfLog
      source = new EventSource(`/api/v1/teams/${teamId}/stream?since=${since}`)
      source.onopen = () => {
        retryMs = firstRetryMs
      }
      source.onmessage = ({ data, lastEventId }) => {
        const { type, competition, challenge, actor, notification } =
          JSON.parse(data)
        receive(
          { type, competition, challenge, actor, notification },
          lastEventId
        )
      }
      source.addEventListener("reset", ({ lastEventId }) =>
        receive(
          { type: this.#lastSeqs.has(teamId) ? "reset" : "opened" },
          lastEventId
        )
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
