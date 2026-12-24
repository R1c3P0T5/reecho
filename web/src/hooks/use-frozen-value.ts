import { useLayoutEffect, useRef } from "react"

/** Gives the value from before `hold` was set, until it is unset. */
export function useFrozenValue<Value>(value: Value, hold: boolean) {
  const last = useRef(value)
  useLayoutEffect(() => {
    if (!hold) last.current = value
  })
  return hold ? last.current : value
}
