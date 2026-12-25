import type { TeamClaim, UserIdentity } from "@/api"
import { ActorLabel } from "@/components/actor-label"
import { ClientAvatar } from "@/components/client-avatar"
import { MemberLabel } from "@/components/member-label"
import { NameLink } from "@/components/name-link"
import { ShowAll } from "@/components/show-all"
import { TimeLeft } from "@/components/time-left"
import { UntrustedText } from "@/components/untrusted-text"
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
        {shown.map(({ challenge, actor, expires_at }) => (
          <li
            key={`${challenge.id} ${actor.client?.id}`}
            className="flex justify-between gap-3 py-0.5"
          >
            <span className="flex min-w-0 flex-wrap items-center gap-x-2">
              <NameLink
                to={`/challenges/${challenge.id}`}
                className="wrap-anywhere"
              >
                <UntrustedText>{challenge.name}</UntrustedText>
              </NameLink>
              {actor.client && (
                <span className="text-muted-foreground">
                  <ActorLabel
                    avatar={<ClientAvatar ownerId={member.id} />}
                    name={actor.client.name}
                  />
                </span>
              )}
            </span>
            <span className="text-muted-foreground">
              <TimeLeft claim={{ expires_at }} />
            </span>
          </li>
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
