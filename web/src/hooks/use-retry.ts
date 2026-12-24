import { useCallback, useEffect, useRef } from "react"

const firstDelayMs = 2_000
const lastDelayMs = 60_000

/** Repeats a failed action until it succeeds or the component unmounts. `action` must be the same on every render. */
export function useRetry(action: () => Promise<void>) {
  const mounted = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const delayMs = useRef(firstDelayMs)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      clearTimeout(timer.current)
    }
  }, [])

  return useCallback(
    async function run() {
      clearTimeout(timer.current)
      try {
        await action()
        delayMs.current = firstDelayMs
      } catch {
        if (!mounted.current) return
        clearTimeout(timer.current)
        timer.current = setTimeout(run, delayMs.current)
        delayMs.current = Math.min(delayMs.current * 2, lastDelayMs)
      }
    },
    [action]
  )
}
