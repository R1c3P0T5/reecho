import { useCallback, useLayoutEffect, useRef } from "react"

/** Gives an event handler that stays the same function, so that memoized components skip rendering. */
export function useStableCallback<Arguments extends unknown[], Result>(
  callback: (...values: Arguments) => Result
) {
  const latest = useRef(callback)
  useLayoutEffect(() => {
    latest.current = callback
  })
  return useCallback((...values: Arguments) => latest.current(...values), [])
}
