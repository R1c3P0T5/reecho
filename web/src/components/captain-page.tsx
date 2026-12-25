import type { ReactNode } from "react"
import { Navigate } from "react-router"

import type { Membership } from "@/api"
import { teamMembersPath } from "@/team-handle"

type Props = { team: Membership; children: ReactNode }

/** Sends a member from a page of captains to the members of the team. */
export function CaptainPage({ team, children }: Props) {
  if (team.role === "captain") return children
  return <Navigate to={teamMembersPath(team.handle)} replace />
}
