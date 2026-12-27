import { Fragment } from "react"

import type { Team } from "@/api"
import { MemberLinkCard } from "@/components/member-link-card"
import { NameLink } from "@/components/name-link"
import { UntrustedText } from "@/components/untrusted-text"
import { useLanguage, useText } from "@/i18n/language"
import { teamMemberPath } from "@/team-handle"

type Props = { handle: string; members: Team["members"] }

/** The sentence that names the members without work, each name a link. */
export function IdleMembers({ handle, members }: Props) {
  const text = useText()
  const { language } = useLanguage()
  const [before, after] = text.notWorking("{names}").split("{names}")
  // The parts of the elements keep the order of the names.
  const names = members.values()
  const parts = new Intl.ListFormat(language).formatToParts(
    members.map(({ name }) => name)
  )
  return (
    <p className="wrap-anywhere pt-2 text-muted-foreground">
      {before}
      {parts.map((part, index) => {
        const member = part.type === "element" ? names.next().value : undefined
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: the parts keep their order
          <Fragment key={index}>
            {member ? (
              <MemberLinkCard userId={member.id}>
                <NameLink
                  className="text-foreground"
                  to={teamMemberPath(handle, member.name)}
                >
                  <UntrustedText>{member.name}</UntrustedText>
                </NameLink>
              </MemberLinkCard>
            ) : (
              part.value
            )}
          </Fragment>
        )
      })}
      {after}
    </p>
  )
}
