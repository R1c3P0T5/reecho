import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"

import type { Challenge, RequestError } from "@/api"

export type FailedChange = { challenge: Challenge; failure: RequestError }

/** What could not be created has only a name. */
export type LateChange = { item: { name: string }; failure: RequestError }

type LateFailures = {
  /** The oldest first. */
  failures: (LateChange & { id: number })[]
  report: (failure: LateChange) => void
  dismiss: (id: number) => void
}

/** Outlives the pages, so that the next one shows the failures. */
export const LateFailureContext = createContext<LateFailures>({
  failures: [],
  report: () => {},
  dismiss: () => {},
})

/** Keeps every failure until the user dismisses it. */
export function useLateFailures(): LateFailures {
  const [failures, setFailures] = useState<LateFailures["failures"]>([])
  return useMemo(
    () => ({
      failures,
      report: (failure) =>
        setFailures((current) => [
          ...current,
          { ...failure, id: (current.at(-1)?.id ?? 0) + 1 },
        ]),
      dismiss: (dismissed) =>
        setFailures((current) => current.filter(({ id }) => id !== dismissed)),
    }),
    [failures]
  )
}

/** Gives a function that takes a failure over once the user has left the page, and tells whether it did. */
export function useLateFailure() {
  const { report } = useContext(LateFailureContext)
  const isOnPage = useRef(false)
  useEffect(() => {
    isOnPage.current = true
    return () => {
      isOnPage.current = false
    }
  }, [])

  return useCallback(
    (item: LateChange["item"], error: unknown) => {
      if (isOnPage.current) return false
      report({ item, failure: error as RequestError })
      return true
    },
    [report]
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
