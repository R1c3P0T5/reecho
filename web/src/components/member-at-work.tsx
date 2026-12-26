import type { TeamClaim, UserIdentity } from "@/api"
import { MemberLabel } from "@/components/member-label"
import { ShowAll } from "@/components/show-all"
import { TeamClaimRow } from "@/components/team-claim-row"
import { useShortened } from "@/hooks/use-shortened"
import { useText } from "@/i18n/language"

const shownAtFirst = 3

type Props = { member: UserIdentity; claims: TeamClaim[] }

/** A member and what they and their clients work on. */
export function MemberAtWork({ member, claims }: Props) {
  const text = useText()
  const { shown, toggle } = useShortened(claims, shownAtFirst)
  return (
    <li className="flex flex-col py-2">
      <p className="font-medium">
        <MemberLabel userId={member.id} name={member.name} />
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
