import { Link } from "react-router"

import type { Membership } from "@/api"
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
        <Link
          to={teamPath(team.handle)}
          className="rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <UntrustedText>{team.name}</UntrustedText>
        </Link>
      </p>
    </div>
  )
}
