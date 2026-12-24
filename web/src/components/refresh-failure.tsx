import type { RequestError } from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = { failure: RequestError; onRetry: () => void }

/** Stands above content that could not be refreshed. */
export function RefreshFailure({ failure, onRetry }: Props) {
  const text = useText()
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <FailureMessage failure={failure} operation={text.notRefreshed} />
      <Button variant="outline" className="border-input" onClick={onRetry}>
        {text.retry}
      </Button>
    </div>
  )
}
