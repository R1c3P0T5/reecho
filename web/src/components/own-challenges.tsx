import { NavLink } from "react-router"

import type { BoardChallenge, Claim } from "@/api"
import { activeClaims, hasExpiredClaim, withShownState } from "@/claims"
import { SidebarItem } from "@/components/sidebar-item"
import { SidebarSection } from "@/components/sidebar-section"
import { stateColor, stateIcons } from "@/components/state-label"
import { useNow } from "@/hooks/use-now"
import type { Text } from "@/i18n/en"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

const maxShown = 8

type Props = { challenges: BoardChallenge[]; userId: string }

/** Unfinished challenges that a member or a client of theirs works on, then those where their claim expired. */
export function OwnChallenges({ challenges, userId }: Props) {
  const text = useText()
  const now = useNow()
  const unfinished = challenges
    .filter(({ state }) => state !== "solved" && state !== "closed")
    .map((challenge) => withShownState(challenge, now))
  const withClaims = unfinished.map((challenge) => ({
    challenge,
    claims: activeClaims(challenge.claims, now).filter(
      ({ actor }) => actor.user.id === userId
    ),
  }))
  const own = [
    ...withClaims.filter(({ claims }) => claims.length > 0),
    ...withClaims.filter(
      ({ challenge, claims }) =>
        claims.length === 0 && hasExpiredClaim(challenge, userId, now)
    ),
  ].slice(0, maxShown)
  if (own.length === 0) return null

  return (
    <SidebarSection title={text.ownChallenges}>
      {own.map(({ challenge: { id, name, state }, claims }) => {
        const StateIcon = stateIcons[state]
        const work = describeClientWork(claims, text)
        return (
          <li key={id}>
            <SidebarItem
              icon={<StateIcon className={stateColor[state]} />}
              label={name}
              detail={work}
              render={
                <NavLink
                  to={`/challenges/${id}`}
                  aria-label={[name, text.states[state], work]
                    .filter((part) => part !== undefined)
                    .map(visibleText)
                    .join(text.listSeparator)}
                />
              }
            />
          </li>
        )
      })}
    </SidebarSection>
  )
}

/** Names the clients where the member does not work on the challenge as well. */
function describeClientWork(claims: Claim[], text: Text) {
  const clients = claims.flatMap(({ actor: { client } }) => client?.name ?? [])
  if (clients.length === 0 || clients.length < claims.length) return
  return text.clientsAtWork(clients.join(text.listSeparator))
}
