import { useMemo } from "react"

import type { RequestError } from "@/api"
import { describeFailure } from "@/i18n/describe-failure"
import { useText } from "@/i18n/language"

/** Puts a failure under the field that caused it, given the field of each error code. */
export function useFieldErrors(
  failure: RequestError | undefined,
  fieldOfCode: Record<string, string>
) {
  const text = useText()
  const field = failure?.code && fieldOfCode[failure.code]
  // The form focuses the wrong field whenever this object changes.
  return useMemo(
    () =>
      failure && field
        ? { [field]: describeFailure(failure, text) }
        : undefined,
    [failure, field, text]
  )
}
