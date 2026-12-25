import type { ChallengeVersion } from "@/api"

/** Goes on from a seen version over those that the user made. */
function seenWithOwn(
  versions: ChallengeVersion[],
  seen: number,
  userId: string
) {
  let last = seen
  for (const { version, actor } of versions.toReversed()) {
    const isOwn = actor.user?.id === userId && !actor.agent
    if (version === last + 1 && isOwn) last = version
  }
  return last
}

/** The two versions to compare for what others changed since the user looked, or null. */
export function unseenRange(
  versions: ChallengeVersion[],
  seen: number,
  userId: string,
  current: number
) {
  const from = seenWithOwn(versions, seen, userId)
  // The list tells whose version it is, so a newer version waits for it.
  const to = versions[0]?.version ?? current
  return from < to ? { from, to } : null
}
