import type { RequestError } from "@/api"
import { describeFailure } from "@/i18n/describe-failure"
import { useText } from "@/i18n/language"

export function FormFailure({ failure }: { failure: RequestError }) {
  const text = useText()
  return (
    <p role="alert" className="text-destructive">
      {describeFailure(failure, text)}
    </p>
  )
}
