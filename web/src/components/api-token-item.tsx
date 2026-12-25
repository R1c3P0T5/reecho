import type { ApiToken, Competition } from "@/api"
import { DateTime } from "@/components/date-time"
import { RevokeApiToken } from "@/components/revoke-api-token"
import { UntrustedText } from "@/components/untrusted-text"
import { itemId } from "@/hooks/use-item-to-focus"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"

type Props = {
  token: ApiToken
  /** Unset where it is clear whose token it is. */
  owner?: string
  competitions: Competition[]
  onRevoked: () => Promise<void>
}

export function ApiTokenItem({ token, owner, competitions, onRevoked }: Props) {
  const text = useText()
  const now = useNow()
  const isExpired =
    token.expires_at !== null && Date.parse(token.expires_at) <= now
  const competition = competitions.find(({ id }) => id === token.competition)
  return (
    <li
      id={itemId("token", token.id)}
      className="flex items-center justify-between gap-4 py-2"
    >
      <div className="wrap-anywhere">
        <p>
          <UntrustedText>{token.name}</UntrustedText>
        </p>
        <div className="flex flex-wrap gap-x-4 text-muted-foreground">
          {owner && (
            <p>
              <UntrustedText>{text.tokenOwner(owner)}</UntrustedText>
            </p>
          )}
          <p>{token.read_only ? text.readOnly : text.readAndWrite}</p>
          <p>
            {token.competition ? (
              <UntrustedText>
                {competition?.name ?? text.deletedCompetition}
              </UntrustedText>
            ) : (
              text.everyCompetition
            )}
          </p>
          <p>
            {token.expires_at ? (
              <>
                {isExpired ? text.expired : text.expires}{" "}
                <DateTime>{token.expires_at}</DateTime>
              </>
            ) : (
              text.neverExpires
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-x-4 text-muted-foreground">
          <p>
            {token.last_used_at ? (
              <>
                {text.lastUsed} <DateTime>{token.last_used_at}</DateTime>
              </>
            ) : (
              text.neverUsed
            )}
          </p>
          <p>
            {text.created} <DateTime>{token.created_at}</DateTime>
          </p>
        </div>
      </div>
      <RevokeApiToken token={token} onRevoked={onRevoked} />
    </li>
  )
}
