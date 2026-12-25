import { Invitation } from "@/components/invitation"
import { LinkProblem } from "@/components/link-problem"
import { useFragmentToken } from "@/hooks/use-fragment-token"
import type { SessionControl } from "@/hooks/use-session"
import { useText } from "@/i18n/language"

export function InvitePage({ control }: { control: SessionControl }) {
  const text = useText()
  const token = useFragmentToken()
  if (!token) return <LinkProblem problem={text.inviteMissing} />
  return <Invitation key={token} token={token} control={control} />
}
