import type { Team, TeamClaim } from "@/api"
import { MemberAtWork } from "@/components/member-at-work"
import { UntrustedText } from "@/components/untrusted-text"
import { useNow } from "@/hooks/use-now"
import { formatList } from "@/i18n/format-list"
import { useLanguage, useText } from "@/i18n/language"
import { unexpired } from "@/team-claims"

type Props = { members: Team["members"]; claims: TeamClaim[] }

/** The members with claims, then the names of the others. */
export function MembersAtWork({ members, claims }: Props) {
  const text = useText()
  const { language } = useLanguage()
  const active = unexpired(claims, useNow())
  const all = members.map((member) => ({
    member,
    claims: active.filter(({ actor }) => actor.user.id === member.id),
  }))
  const working = all.filter(({ claims }) => claims.length > 0)
  const others = all.filter(({ claims }) => claims.length === 0)
  return (
    <>
      {working.length > 0 && (
        <ul className="divide-y border-b">
          {working.map(({ member, claims }) => (
            <MemberAtWork key={member.id} member={member} claims={claims} />
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <p className="wrap-anywhere pt-2 text-muted-foreground">
          <UntrustedText>
            {text.notWorking(
              formatList(
                others.map(({ member }) => member.name),
                language
              )
            )}
          </UntrustedText>
        </p>
      )}
    </>
  )
}
