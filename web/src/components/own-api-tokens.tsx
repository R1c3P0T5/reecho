import type { User } from "@/api"
import { ApiTokenItem } from "@/components/api-token-item"
import { NewApiToken } from "@/components/new-api-token"
import { RefreshFailure } from "@/components/refresh-failure"
import { SettingsSection } from "@/components/settings-section"
import { UntrustedText } from "@/components/untrusted-text"
import { WhenLoaded } from "@/components/when-loaded"
import { apiTokensHeadingId } from "@/hooks/use-item-to-focus"
import { useLoaded } from "@/hooks/use-loaded"
import { useEventsPerTeam } from "@/hooks/use-team-events"
import { useText } from "@/i18n/language"
import { getApiTokensOfTeams, teamApiTokenEvents } from "@/team-api-tokens"

/** The user is in at least one team. */
export function OwnApiTokens({ user }: { user: User }) {
  const text = useText()
  const teamIds = user.teams.map(({ id }) => id)
  const { loaded, refreshFailure, reload, refresh, retry } = useLoaded(
    getApiTokensOfTeams,
    teamIds.join(" ")
  )
  useEventsPerTeam(teamIds, teamApiTokenEvents, refresh)
  const teams = loaded.state === "loaded" ? loaded.value : []
  const teamsWithOwn = teams
    .map((team) => ({
      ...team,
      name: user.teams.find(({ id }) => id === team.teamId)?.name ?? "",
      // A captain gets the apiTokens of every member.
      apiTokens: team.apiTokens.filter((token) => token.owner.id === user.id),
    }))
    .filter(({ apiTokens }) => apiTokens.length > 0)

  return (
    <SettingsSection
      title={text.apiTokens}
      headingId={apiTokensHeadingId}
      // Stays whatever the list does: its dialog holds input, then the only copy of a token.
      action={<NewApiToken teams={user.teams} onCreated={refresh} />}
    >
      {refreshFailure && (
        <RefreshFailure failure={refreshFailure} onRetry={refresh} />
      )}
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {() =>
          teamsWithOwn.length > 0 ? (
            <div className="flex flex-col gap-4">
              {teamsWithOwn.map(({ teamId, name, apiTokens, competitions }) => (
                <div key={teamId} className="flex flex-col gap-2">
                  {user.teams.length > 1 && (
                    <h3 className="wrap-anywhere text-muted-foreground">
                      <UntrustedText>{name}</UntrustedText>
                    </h3>
                  )}
                  <ul className="divide-y border-y">
                    {apiTokens.map((token) => (
                      <ApiTokenItem
                        key={token.id}
                        token={token}
                        competitions={competitions}
                        onRevoked={reload}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-pretty text-muted-foreground">
              {text.noOwnApiTokens}
            </p>
          )
        }
      </WhenLoaded>
    </SettingsSection>
  )
}
