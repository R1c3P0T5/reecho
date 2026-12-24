import { type TabReport, type TeamEventType, TeamStreams } from "@/team-streams"
import type { TabMessage } from "@/team-streams-worker"

type Listener = (type: TeamEventType) => void

const listenersOfTeam = new Map<string, Set<Listener>>()
const anyTeamListeners = new Set<Listener>()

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

function notify(teamId: string, type: TeamEventType) {
  const listeners = listenersOfTeam.get(teamId)
  if (!listeners) return
  for (const listener of [...listeners, ...anyTeamListeners]) listener(type)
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
    teamIds: [...listenersOfTeam.keys()],
    visible: document.visibilityState === "visible",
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
  const send = (message: TabMessage) => worker.port.postMessage(message)
  worker.port.onmessage = ({ data: [teamId, type] }) => notify(teamId, type)
  worker.onerror = () => {
    sendReport = streamInThisTab()
    report()
  }
  const lock = `reecho-tab-${crypto.randomUUID()}`
  navigator.locks.request(lock, () => {
    send({ lock })
    return new Promise(() => {})
  })
  return send
}

function streamInThisTab() {
  const streams = new TeamStreams(2)
  const tab = streams.addTab(notify)
  return (report: TabReport) => streams.update(tab, report)
}
