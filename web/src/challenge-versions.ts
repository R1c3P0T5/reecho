import type { ChallengeVersion, Finding } from "@/api"
import { effectiveVerdict } from "@/findings"

/** Goes on from a seen version over those that the user made. */
function seenWithOwn(
  versions: ChallengeVersion[],
  seen: number,
  userId: string
) {
  let last = seen
  for (const { version, actor } of versions.toReversed()) {
    const isOwn = actor.user?.id === userId && !actor.client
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

/** The changes since a finding was written or last confirmed that can make it wrong. */
export function changesAfterFinding(
  versions: ChallengeVersion[],
  { challenge_version, verdicts }: Finding
) {
  const verdict = effectiveVerdict(verdicts)
  const confirmedAt =
    verdict?.status === "confirmed" ? Date.parse(verdict.at) : 0
  // Changes in versions that are not loaded would be left out.
  if ((versions.at(-1)?.version ?? 0) > challenge_version + 1) return []
  const changed = versions
    .filter(
      ({ version, at }) =>
        version > challenge_version && Date.parse(at) >= confirmedAt
    )
    .flatMap((version) => version.changed)
    .filter((field) => /^(description|files|file:.*)$/s.test(field))
  return [...new Set(changed)]
}
