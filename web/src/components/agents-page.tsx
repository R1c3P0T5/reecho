import { useEffect } from "react"
import { useLocation } from "react-router"

import type { User } from "@/api"
import { OwnAgents } from "@/components/own-agents"
import { PageHeading } from "@/components/page-heading"
import { agentsHeadingId } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

export function AgentsPage({ user }: { user: User }) {
  const text = useText()
  const { hash } = useLocation()

  // After the page heading has taken the focus.
  useEffect(() => {
    if (hash === `#${agentsHeadingId}`) {
      document.getElementById(agentsHeadingId)?.focus()
    }
  }, [hash])

  return (
    <>
      <PageHeading>{text.agentsPage}</PageHeading>
      <div className="page-main">
        {user.teams.length > 0 ? (
          <OwnAgents user={user} />
        ) : (
          <p className="text-muted-foreground">{text.agentsNeedTeam}</p>
        )}
      </div>
    </>
  )
}
