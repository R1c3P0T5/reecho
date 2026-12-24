export type TeamEventType =
  | "team_changed"
  | "member_changed"
  | "invite_added"
  | "invite_deleted"
  | "competition_changed"
  /** Stands for events that the server did not send one by one. */
  | "reset"

type Listener = (type: TeamEventType) => void

const hiddenBeforePauseMs = 60_000
const firstRetryMs = 5_000
const lastRetryMs = 60_000

// A browser opens at most 6 connections to an HTTP/1.1 server, for all of its tabs together.
const maxStreamsPerTab = 2

const streams = new Map<string, { listeners: Set<Listener>; end: () => void }>()

// Outlives the stream, so that the next one of the team continues there.
const lastSeqs = new Map<string, string>()

const anyTeamListeners = new Set<Listener>()

/** Listens to the streams that are open for the listeners of single teams. */
export function onAnyTeamEvent(listener: Listener) {
  anyTeamListeners.add(listener)
  return () => {
    anyTeamListeners.delete(listener)
  }
}

/** Teams beyond the limit of streams send nothing. */
export function onTeamEvent(teamId: string, listener: Listener) {
  let stream = streams.get(teamId)
  if (!stream) {
    if (streams.size === maxStreamsPerTab) return () => {}
    const listeners = new Set<Listener>()
    const end = followTeam(teamId, (type) => {
      for (const notify of [...listeners, ...anyTeamListeners]) notify(type)
    })
    stream = { listeners, end }
    streams.set(teamId, stream)
  }
  const { listeners, end } = stream
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return
    end()
    streams.delete(teamId)
  }
}

function followTeam(teamId: string, notify: Listener) {
  let source: EventSource | undefined
  let retryMs = firstRetryMs
  let retryTimer: number | undefined
  let pauseTimer: number | undefined

  function open() {
    const since = lastSeqs.get(teamId) ?? 0
    const opened = new EventSource(
      `/api/v1/teams/${teamId}/stream?since=${since}`
    )
    opened.onopen = () => {
      retryMs = firstRetryMs
    }
    opened.onmessage = ({ data, lastEventId }) => {
      lastSeqs.set(teamId, lastEventId)
      notify(JSON.parse(data).type)
    }
    opened.addEventListener("reset", ({ lastEventId }) => {
      lastSeqs.set(teamId, lastEventId)
      notify("reset")
    })
    opened.onerror = () => {
      // The browser reconnects by itself, unless the answer was an error.
      if (opened.readyState !== EventSource.CLOSED) return
      retryTimer = window.setTimeout(open, retryMs)
      retryMs = Math.min(retryMs * 2, lastRetryMs)
      // An event source hides the status. The next request for the data shows it.
      notify("reset")
    }
    source = opened
  }

  function pause() {
    window.clearTimeout(retryTimer)
    source?.close()
    source = undefined
  }

  function followVisibility() {
    window.clearTimeout(pauseTimer)
    if (document.visibilityState === "hidden") {
      pauseTimer = window.setTimeout(pause, hiddenBeforePauseMs)
    } else if (!source) {
      open()
    }
  }

  document.addEventListener("visibilitychange", followVisibility)
  followVisibility()
  return () => {
    document.removeEventListener("visibilitychange", followVisibility)
    window.clearTimeout(pauseTimer)
    pause()
  }
}
