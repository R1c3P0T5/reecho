import { useEffect, useRef } from "react"

/** For what a request does after its answer, which can come when the component is gone. */
export function useIsMounted() {
  const isMounted = useRef(false)
  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
    }
  }, [])
  return isMounted
}
