import { type Tab, type TabReport, TeamStreams } from "@/team-streams"

// A browser opens at most 6 connections to an HTTP/1.1 server, for all of its tabs together.
const streams = new TeamStreams(4)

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
