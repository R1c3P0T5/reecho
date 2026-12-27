import type { TeamClaim, UserIdentity } from "@/api"
import { MemberAvatar } from "@/components/member-avatar"
import { MemberLinkCard } from "@/components/member-link-card"
import { NameLink } from "@/components/name-link"
import { ShowAll } from "@/components/show-all"
import { TeamClaimRow } from "@/components/team-claim-row"
import { UntrustedText } from "@/components/untrusted-text"
import { useShortened } from "@/hooks/use-shortened"
import { useText } from "@/i18n/language"

const shownAtFirst = 3

type Props = {
  member: UserIdentity
  claims: TeamClaim[]
  /** The path of the member page. */
  page: string
}

/** A member and what they and their clients work on. */
export function MemberAtWork({ member, claims, page }: Props) {
  const text = useText()
  const { shown, toggle } = useShortened(claims, shownAtFirst)
  return (
    <li className="flex flex-col py-2">
      <p className="flex gap-1.5 font-medium">
        <span className="flex h-lh shrink-0 items-center">
          <MemberAvatar userId={member.id} name={member.name} />
        </span>
        <MemberLinkCard userId={member.id}>
          <NameLink to={page} className="wrap-anywhere line-clamp-2 min-w-0">
            <UntrustedText>{member.name}</UntrustedText>
          </NameLink>
        </MemberLinkCard>
      </p>
      <ul className="pl-6.5">
        {shown.map((claim) => (
          <TeamClaimRow
            key={`${claim.challenge.id} ${claim.actor.client?.id}`}
            claim={claim}
          />
        ))}
      </ul>
      {toggle && (
        <ShowAll
          {...toggle}
          label={text.moreItems(claims.length - shownAtFirst)}
        />
      )}
    </li>
  )
}
