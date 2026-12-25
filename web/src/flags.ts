import type { BoardChallenge, Flag, UnsubmittedFlags } from "@/api"
import { acceptsWork } from "@/claims"

const waitsSince = ({ at, judgment }: Flag) => judgment?.at ?? at

/** Sums up the flags, as the board has them. */
export function unsubmittedFlags(flags: Flag[]): UnsubmittedFlags {
  const [oldest, ...others] = flags
    .filter(({ status }) => status === "unsubmitted")
    .sort((a, b) => Date.parse(waitsSince(a)) - Date.parse(waitsSince(b)))
  return oldest
    ? {
        unsubmitted: others.length + 1,
        oldest_unsubmitted: { actor: oldest.actor, at: waitsSince(oldest) },
      }
    : { unsubmitted: 0, oldest_unsubmitted: null }
}

/** The challenges in review, and others that someone moved with an unsubmitted flag. The one that has waited longest goes first. */
export const challengesToReview = (challenges: BoardChallenge[]) =>
  challenges
    .filter(
      (challenge) =>
        acceptsWork(challenge) &&
        (challenge.state === "review" || challenge.flags.unsubmitted > 0)
    )
    .map((challenge) => {
      const oldest = challenge.flags.oldest_unsubmitted
      return { challenge, since: oldest?.at ?? challenge.state_since }
    })
    .sort((a, b) => Date.parse(a.since) - Date.parse(b.since))
