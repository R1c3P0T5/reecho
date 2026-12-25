import { useState } from "react"

import type { User } from "@/api"
import { DeletedTeams } from "@/components/deleted-teams"
import { HomeOverview } from "@/components/home-overview"
import { NewTeam } from "@/components/new-team"
import { NoTeam } from "@/components/no-team"
import { PageHeading } from "@/components/page-heading"
import { useText } from "@/i18n/language"

type Props = { user: User; onTeamsChanged: () => Promise<void> }

export function Home({ user, onTeamsChanged }: Props) {
  const text = useText()
  const [creatingTeam, setCreatingTeam] = useState(false)

  return (
    <>
      <PageHeading>{text.home}</PageHeading>
      {user.teams.length > 0 ? (
        <HomeOverview
          teams={user.teams}
          userId={user.id}
          onTeamsChanged={onTeamsChanged}
        />
      ) : (
        <>
          <NoTeam onCreateTeam={() => setCreatingTeam(true)} />
          <div className="page-main empty:hidden">
            <DeletedTeams teams={user.teams} onRestored={onTeamsChanged} />
          </div>
        </>
      )}
      <NewTeam
        open={creatingTeam}
        onOpenChange={setCreatingTeam}
        onCreated={onTeamsChanged}
      />
    </>
  )
}
