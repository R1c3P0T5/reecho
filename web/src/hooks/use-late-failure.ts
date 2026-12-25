import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react"

import type { Challenge, RequestError } from "@/api"
import { useIsMounted } from "@/hooks/use-is-mounted"
import type { Text } from "@/i18n/en"

export type FailedChange = { challenge: Challenge; failure: RequestError }

/** Tells what became of the input. */
type InputNotice = (text: Text) => string | undefined

export type EnteredField = { label: string; value: string }

/** Leaves out what the user left empty. */
export const enteredFields = (
  fields: [label: string, value: string | number | null | undefined][]
): EnteredField[] =>
  fields.flatMap(([label, value]) =>
    value || value === 0 ? { label, value: String(value) } : []
  )

/** Lists the input, which the notice can show. Never a flag, nor a note on one. */
export type EnteredInput = (text: Text) => EnteredField[]

export type LinkedPage = { path: string; label: (text: Text) => string }

/** What could not be created has only a name. */
export type LateChange = {
  item: { name: string }
  failure: RequestError
  aboutInput?: InputNotice
  input?: EnteredInput
  /** Where the input waits. */
  page?: LinkedPage
}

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

/** Gives a function that takes a failure over once the component is gone, and tells whether it did. */
export function useLateFailure() {
  const { report } = useContext(LateFailureContext)
  const isMounted = useIsMounted()

  return useCallback(
    (
      item: LateChange["item"],
      error: unknown,
      aboutInput?: InputNotice,
      input?: EnteredInput,
      page?: LinkedPage
    ) => {
      if (isMounted.current) return false
      report({
        item,
        failure: error as RequestError,
        aboutInput,
        input,
        page,
      })
      return true
    },
    [report, isMounted]
  )
}

/** Gives a function that passes a request through and shows its failure once the component is gone. */
export function useLateReport(challenge: Challenge, aboutInput?: InputNotice) {
  const takeOverLate = useLateFailure()
  return async <Answer>(request: Promise<Answer>, input?: EnteredInput) => {
    try {
      return await request
    } catch (error) {
      takeOverLate(challenge, error, aboutInput, input)
      throw error
    }
  }
}
