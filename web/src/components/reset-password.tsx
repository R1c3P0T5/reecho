import { useState } from "react"

import { lookUpResetLink } from "@/api"
import { CenteredPage } from "@/components/centered-page"
import { LinkProblem } from "@/components/link-problem"
import { LoadingFailedPage } from "@/components/loading-failed-page"
import { LoadingPage } from "@/components/loading-page"
import { ResetPasswordForm } from "@/components/reset-password-form"
import { Button } from "@/components/ui/button"
import { UntrustedText } from "@/components/untrusted-text"
import { useLoaded } from "@/hooks/use-loaded"
import { useText } from "@/i18n/language"

export function ResetPassword({ token }: { token: string }) {
  const text = useText().resetPassword
  const { loaded, retry } = useLoaded(lookUpResetLink, token)
  const [done, setDone] = useState(false)

  if (done) {
    return (
      <CenteredPage title={text.doneTitle} description={text.done}>
        {/* A full load forgets a session that the reset has ended. */}
        <Button size="lg" nativeButton={false} render={<a href="/" />}>
          {text.logIn}
        </Button>
      </CenteredPage>
    )
  }
  if (loaded.state === "loading") return <LoadingPage />
  if (loaded.state === "failed") {
    const { failure } = loaded
    if (failure.code !== "unusable_reset_link") {
      return <LoadingFailedPage failure={failure} onRetry={retry} />
    }
    return (
      <LinkProblem
        problem={{ title: text.unusableTitle, detail: text.unusable }}
      />
    )
  }
  return (
    <CenteredPage title={text.title} description={text.detail}>
      <p className="wrap-anywhere font-medium text-base">
        <UntrustedText>{loaded.value.name}</UntrustedText>
      </p>
      <ResetPasswordForm
        token={token}
        name={loaded.value.name}
        onDone={() => setDone(true)}
      />
    </CenteredPage>
  )
}
