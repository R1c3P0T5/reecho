import { useMemberNames } from "@/hooks/use-member-names"
import { useNow } from "@/hooks/use-now"
import { formatAge } from "@/i18n/format-duration"
import { useLanguage, useText } from "@/i18n/language"

type Props = {
  memberId: string
  lastActivityAt: number | null
  workingClients: number
}

/** Tells how long a member without a running claim is idle, or that they left the team. */
export function MemberStatus({
  memberId,
  lastActivityAt,
  workingClients,
}: Props) {
  const text = useText()
  const isMember = useMemberNames().has(memberId)
  if (!isMember) return text.dashboard.leftTeam
  return (
    <>
      <IdleTime lastActivityAt={lastActivityAt} />
      {workingClients > 0 &&
        text.listSeparator + text.dashboard.workingClients(workingClients)}
    </>
  )
}

/** The time since the last activity of a member or a client. */
export function IdleTime({ lastActivityAt }: Pick<Props, "lastActivityAt">) {
  const text = useText().dashboard
  const { language } = useLanguage()
  const now = useNow()
  if (lastActivityAt === null) return text.noActivity
  return text.idle(formatAge(now - lastActivityAt, language))
}
