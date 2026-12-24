import { useEffect, useState } from "react"

const refreshIntervalMs = 15_000

export function useNow() {
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), refreshIntervalMs)
    return () => clearInterval(timer)
  }, [])

  return now
}
