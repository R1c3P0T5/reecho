import { type Tab, type TabReport, TeamStreams } from "@/team-streams"

// A browser opens at most 6 connections to an HTTP/1.1 server, for all of its tabs together.
const limit = 4
const streams = new TeamStreams(limit)

// Tabs of another build of the app start a worker of their own, which shares those connections.
// The newest worker takes the lock. Another opens no stream while that one lives: its tabs poll.
function holdStreams(options: LockOptions) {
  navigator.locks
    .request("reecho-team-streams", options, () => {
      streams.setLimit(limit)
      return new Promise(() => {})
    })
    .catch(() => {
      streams.setLimit(0)
      holdStreams({})
    })
}
holdStreams({ steal: true })

/** `lock` names a lock that the tab holds until it is gone. */
export type TabMessage = { lock: string; report: TabReport }

addEventListener("connect", (event) => {
  const [port] = (event as MessageEvent).ports
  let tab: Tab | undefined

  function addTab(lock: string) {
    const added = streams.addTab((teamId, event) =>
      port.postMessage([teamId, event])
    )
    navigator.locks.request(lock, () => streams.removeTab(added))
    return added
  }

  port.onmessage = ({ data }: MessageEvent<TabMessage>) => {
    tab ??= addTab(data.lock)
    streams.update(tab, data.report)
  }
})
