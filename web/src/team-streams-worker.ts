import { type TabReport, TeamStreams } from "@/team-streams"

// A browser opens at most 6 connections to an HTTP/1.1 server, for all of its tabs together.
const streams = new TeamStreams(4)

/** A tab sends the name of a lock that it holds until it is gone, and then its reports. */
export type TabMessage = { lock: string } | TabReport

addEventListener("connect", (event) => {
  const [port] = (event as MessageEvent).ports
  const tab = streams.addTab((teamId, event) =>
    port.postMessage([teamId, event])
  )
  port.onmessage = ({ data }: MessageEvent<TabMessage>) => {
    if ("lock" in data) {
      navigator.locks.request(data.lock, () => streams.removeTab(tab))
    } else {
      streams.update(tab, data)
    }
  }
})
