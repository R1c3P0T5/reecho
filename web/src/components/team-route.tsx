import { Fragment, type ReactNode } from "react"
import { useParams } from "react-router"

import type { Membership } from "@/api"
import { PageNotFound } from "@/components/page-not-found"
import { useTeamByHandle } from "@/hooks/use-team-by-handle"

type Props = {
  teams: Membership[]
  /** Gives the path of this page for a handle of the team. */
  pathOf: (handle: string) => string
  children: (team: Membership) => ReactNode
}

/** Gives a page the team that its URL names. */
export function TeamRoute({ teams, pathOf, children }: Props) {
  const { handle = "" } = useParams()
  const team = useTeamByHandle(teams, handle, pathOf)
  if (!team) return <PageNotFound />
  // Nothing of one team may stay for the next.
  return <Fragment key={team.id}>{children(team)}</Fragment>
}
