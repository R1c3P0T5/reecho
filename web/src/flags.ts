import type {
  BoardChallenge,
  ChallengeState,
  Flag,
  FlagStatus,
  FullChallenge,
  UnsubmittedFlags,
} from "@/api"
import { acceptsWork } from "@/claims"

export const flagElementId = (id: string) => `flag-${id}`

/** The status of a flag on the page, which has nothing in it that a dialog would focus instead. */
export const flagElement = (id: string) =>
  document.getElementById(flagElementId(id))

const withStatus = (flags: Flag[], wanted: FlagStatus) =>
  flags.filter(({ status }) => status === wanted)

const waitsSince = ({ at, judgment }: Flag) => judgment?.at ?? at

/** The unsubmitted flags, the one that has waited longest first. */
const flagsToCheck = (flags: Flag[]) =>
  withStatus(flags, "unsubmitted").sort(
    (a, b) => Date.parse(waitsSince(a)) - Date.parse(waitsSince(b))
  )

/** Sums up the flags, as the board has them. */
export function unsubmittedFlags(flags: Flag[]): UnsubmittedFlags {
  const [oldest, ...others] = flagsToCheck(flags)
  return oldest
    ? {
        unsubmitted: others.length + 1,
        oldest_unsubmitted: { actor: oldest.actor, at: waitsSince(oldest) },
      }
    : { unsubmitted: 0, oldest_unsubmitted: null }
}

/** The accepted flags first, then those to check, the longest wait first. */
export const flagsByRelevance = (flags: Flag[]) => [
  ...withStatus(flags, "accepted"),
  ...flagsToCheck(flags),
  ...withStatus(flags, "rejected").reverse(),
]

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

/** Keeps the order, which is by age. */
export const withFlag = (
  challenge: FullChallenge,
  flag: Flag
): FullChallenge => ({
  ...challenge,
  flags: challenge.flags.some(({ id }) => id === flag.id)
    ? challenge.flags.map((each) => (each.id === flag.id ? flag : each))
    : [...challenge.flags, flag],
})

// The server moves the challenge by the same rules.

export const stateAfterSaving = (state: ChallengeState): ChallengeState =>
  ["open", "doing", "stuck"].includes(state) ? "review" : state
