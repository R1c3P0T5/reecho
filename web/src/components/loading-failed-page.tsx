import type { RequestError } from "@/api"
import { CenteredPage } from "@/components/centered-page"
import { Button } from "@/components/ui/button"
import { describeFailure } from "@/i18n/describe-failure"
import { useText } from "@/i18n/language"

type Props = { failure: RequestError; onRetry: () => void }

export function LoadingFailedPage({ failure, onRetry }: Props) {
  const text = useText()
  return (
    <CenteredPage
      title={text.sessionFailed}
      description={describeFailure(failure, text)}
    >
      <Button
        size="lg"
        autoFocus
        aria-describedby="page-description"
        onClick={onRetry}
      >
        {text.retry}
      </Button>
    </CenteredPage>
  )
}
