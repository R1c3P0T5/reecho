import { ApiTokenItem } from "@/components/api-token-item"
import { RefreshFailure } from "@/components/refresh-failure"
import { SettingsSection } from "@/components/settings-section"
import { WhenLoaded } from "@/components/when-loaded"
import { apiTokensHeadingId } from "@/hooks/use-item-to-focus"
import { useLoaded } from "@/hooks/use-loaded"
import { useTeamEvents } from "@/hooks/use-team-events"
import { useText } from "@/i18n/language"
import { getTeamApiTokens, teamApiTokenEvents } from "@/team-api-tokens"

/** Shows a captain the apiTokens of every member. */
export function TeamApiTokens({ teamId }: { teamId: string }) {
  const text = useText()
  const { loaded, refreshFailure, reload, refresh, retry } = useLoaded(
    getTeamApiTokens,
    teamId
  )
  useTeamEvents(teamId, teamApiTokenEvents, refresh)

  return (
    <SettingsSection title={text.apiTokens} headingId={apiTokensHeadingId}>
      <p className="text-pretty text-muted-foreground">
        {text.teamApiTokensHint}
      </p>
      {refreshFailure && (
        <RefreshFailure failure={refreshFailure} onRetry={refresh} />
      )}
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {({ apiTokens, competitions }) =>
          apiTokens.length > 0 ? (
            <ul className="divide-y border-y">
              {apiTokens.map((token) => (
                <ApiTokenItem
                  key={token.id}
                  token={token}
                  owner={token.owner.name}
                  competitions={competitions}
                  onRevoked={reload}
                />
              ))}
            </ul>
          ) : (
            <p className="text-pretty text-muted-foreground">
              {text.noTeamApiTokens}
            </p>
          )
        }
      </WhenLoaded>
    </SettingsSection>
  )
}
