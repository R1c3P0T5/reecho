import { useEffect, useState } from "react"

const pollIntervalMs = 5000

export type Status =
  | { state: "checking" | "healthy" | "unreachable" }
  | { state: "failing"; httpStatus: number }

async function checkServer(): Promise<Status> {
  try {
    const { ok, status } = await fetch("/healthz", {
      cache: "no-store",
      signal: AbortSignal.timeout(pollIntervalMs),
    })
    return ok ? { state: "healthy" } : { state: "failing", httpStatus: status }
  } catch {
    return { state: "unreachable" }
  }
}

export function useServerStatus() {
  const [status, setStatus] = useState<Status>({ state: "checking" })

  useEffect(() => {
    let active = true
    let timer: number

    async function poll() {
      const next = await checkServer()
      if (!active) {
        return
      }
      setStatus(next)
      timer = window.setTimeout(poll, pollIntervalMs)
    }

    poll()
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [])

  return status
}
