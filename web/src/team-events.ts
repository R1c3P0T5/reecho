import { type TabReport, type TeamEvent, TeamStreams } from "@/team-streams"
import type { TabMessage } from "@/team-streams-worker"

type Listener = (event: TeamEvent) => void

const listenersOfTeam = new Map<string, Set<Listener>>()
const anyTeamListeners = new Set<Listener>()
/** The position of the last event of each team that reached this tab. */
const lastSeqs = new Map<string, number>()

let events = 0

/** The number of events that have reached this tab. */
export const eventCount = () => events

export const lastSeqOf = (teamId: string) => lastSeqs.get(teamId)

let keepsStreams = false

/** For as long as this tab may have to show a desktop notification. */
export function keepStreamsWhileHidden(kept: boolean) {
  keepsStreams = kept
  reportSoon()
}

let sendReport: ((report: TabReport) => void) | undefined
let reportPending = false

/** Listens to the teams that have listeners of their own. */
export function onAnyTeamEvent(listener: Listener) {
  anyTeamListeners.add(listener)
  return () => {
    anyTeamListeners.delete(listener)
  }
}

export function onTeamEvent(teamId: string, listener: Listener) {
  const listeners = listenersOfTeam.get(teamId) ?? new Set()
  listenersOfTeam.set(teamId, listeners.add(listener))
  reportSoon()
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) listenersOfTeam.delete(teamId)
    reportSoon()
  }
}

function notify(teamId: string, event: TeamEvent) {
  events++
  if (event.seq) lastSeqs.set(teamId, event.seq)
  const listeners = listenersOfTeam.get(teamId)
  if (!listeners) return
  for (const listener of [...listeners, ...anyTeamListeners]) listener(event)
}

/** Sends one report for all listeners that a change of page removes and adds. */
function reportSoon() {
  if (reportPending) return
  reportPending = true
  queueMicrotask(() => {
    reportPending = false
    report()
  })
}

function report() {
  if (!sendReport) {
    sendReport = connect()
    document.addEventListener("visibilitychange", report)
    // The focused tab goes first when the teams exceed the limit of streams.
    addEventListener("focus", report)
  }
  sendReport({
    // The sidebar follows every team, so those that the page shows have more listeners.
    teamIds: [...listenersOfTeam]
      .sort(([, a], [, b]) => b.size - a.size)
      .map(([teamId]) => teamId),
    visible: document.visibilityState === "visible",
    keepsStreams,
  })
}

function connect() {
  // Only the lock tells the worker that a tab is gone.
  return "SharedWorker" in window && navigator.locks
    ? connectToWorker()
    : streamInThisTab()
}

function connectToWorker() {
  const worker = new SharedWorker(
    new URL("./team-streams-worker.ts", import.meta.url),
    { type: "module" }
  )
  worker.port.onmessage = ({ data: [teamId, event] }) => notify(teamId, event)
  worker.onerror = () => {
    sendReport = streamInThisTab()
    report()
  }
  const lock = `reecho-tab-${crypto.randomUUID()}`
  // The worker takes the lock for free when it asks before the tab holds it.
  const locked = new Promise<void>((resolve) => {
    navigator.locks.request(lock, () => {
      resolve()
      return new Promise(() => {})
    })
  })
  return async (report: TabReport) => {
    await locked
    const message: TabMessage = { lock, report }
    worker.port.postMessage(message)
  }
}

function streamInThisTab() {
  const streams = new TeamStreams(2)
  const tab = streams.addTab(notify)
  // Every tab has streams of its own here, and hidden ones would use up the connections.
  return (report: TabReport) =>
    streams.update(tab, { ...report, keepsStreams: false })
}
