import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from "react"

import type { Challenge, RequestError } from "@/api"

export type FailedChange = { challenge: Challenge; failure: RequestError }

/** A challenge that could not be created has only a name. */
export type LateChange = { challenge: { name: string }; failure: RequestError }

type LateFailure = {
  failed?: LateChange
  setFailed: (failed?: LateChange) => void
}

/** Outlives the pages, so that the next one shows the failure. */
export const LateFailureContext = createContext<LateFailure>({
  setFailed: () => {},
})

/** Gives a function that takes a failure over once the user has left the page, and tells whether it did. */
export function useLateFailure() {
  const { setFailed } = useContext(LateFailureContext)
  const isOnPage = useRef(false)
  useEffect(() => {
    isOnPage.current = true
    return () => {
      isOnPage.current = false
    }
  }, [])

  return useCallback(
    (challenge: LateChange["challenge"], error: unknown) => {
      if (isOnPage.current) return false
      setFailed({ challenge, failure: error as RequestError })
      return true
    },
    [setFailed]
  )
}

/** Gives a function that passes a request through and shows its failure once the user has left the page. */
export function useLateReport(challenge: Challenge) {
  const takeOverLate = useLateFailure()
  return async <Answer>(request: Promise<Answer>) => {
    try {
      return await request
    } catch (error) {
      takeOverLate(challenge, error)
      throw error
    }
  }
}
