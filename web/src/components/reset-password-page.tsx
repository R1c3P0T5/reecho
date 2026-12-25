import { LinkProblem } from "@/components/link-problem"
import { ResetPassword } from "@/components/reset-password"
import { useFragmentToken } from "@/hooks/use-fragment-token"
import { useText } from "@/i18n/language"

export function ResetPasswordPage() {
  const text = useText().resetPassword
  const token = useFragmentToken()
  if (!token) {
    return (
      <LinkProblem
        problem={{ title: text.missingTitle, detail: text.missing }}
      />
    )
  }
  return <ResetPassword key={token} token={token} />
}
