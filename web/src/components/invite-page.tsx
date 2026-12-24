import { Invitation } from "@/components/invitation"
import { InviteProblem } from "@/components/invite-problem"
import { useInviteToken } from "@/hooks/use-invite-token"
import type { SessionControl } from "@/hooks/use-session"
import { useText } from "@/i18n/language"

export function InvitePage({ control }: { control: SessionControl }) {
  const text = useText()
  const token = useInviteToken()
  if (!token) return <InviteProblem problem={text.inviteMissing} />
  return <Invitation key={token} token={token} control={control} />
}
