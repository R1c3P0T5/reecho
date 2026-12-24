import type { RequestError } from "@/api"
import { describeFailure } from "@/i18n/describe-failure"
import { useText } from "@/i18n/language"

type Props = {
  failure: RequestError
  /** What failed, where the page does not show it. */
  operation?: string
}

export function FailureMessage({ failure, operation }: Props) {
  const text = useText()
  const reason = describeFailure(failure, text)
  return (
    <p role="alert" className="text-destructive">
      {operation ? text.sentences(operation, reason) : reason}
    </p>
  )
}
