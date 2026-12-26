import type { Membership } from "@/api"
import { NameLink } from "@/components/name-link"
import { PageHeading } from "@/components/page-heading"
import { UntrustedText } from "@/components/untrusted-text"
import { teamPath } from "@/team-handle"

type Props = {
  title: string
  team: Membership
  /** For a heading that takes the focus when an item of the page is gone. */
  id?: string
}

/** The heading of a page of a team, over the name of the team. */
export function TeamPageHeading({ title, team, id }: Props) {
  return (
    <div className="flex flex-col gap-1">
      <PageHeading id={id}>{title}</PageHeading>
      <p className="wrap-anywhere text-pretty text-muted-foreground">
        <NameLink
          to={teamPath(team.handle)}
          className="font-medium text-foreground"
        >
          <UntrustedText>{team.name}</UntrustedText>
        </NameLink>
      </p>
    </div>
  )
}
