import type {
  BoardChallenge,
  Comment,
  Finding,
  FindingStatus,
  Flag,
  FullChallenge,
  Verdict,
} from "@/api"
import { expiredClaimants, lastWorker } from "@/claims"
import { unsubmittedFlags } from "@/flags"
import type { Text } from "@/i18n/en"
import { serverNow } from "@/server-clock"

/** Such as #1, #3. */
export const listed = (numbers: number[], text: Text) =>
  numbers.map((number) => `#${number}`).join(text.listSeparator)

export const findingElementId = (number: number) => `finding-${number}`

/** What a dialog gives the focus back to. It would take the first link inside of the finding itself. */
export const findingTitleId = (number: number) => `finding-title-${number}`

export const findingsHeadingId = "findings"

export const commentElementId = (id: string) => `comment-${id}`

/** Whether the hash of an address names one of the comments. */
export const namesComment = (hash: string, comments: Comment[]) =>
  comments.some(({ id }) => hash === `#${commentElementId(id)}`)

/** The finding that the hash names, such as #3, or holds the comment that it names. */
export const linkedFinding = (findings: Finding[], hash: string) =>
  findings.find(
    ({ number, comments }) =>
      hash === `#${number}` || namesComment(hash, comments)
  )

/** The title of a finding, or of the list where the filter hides it. */
export const findingOrHeading = (number: number) =>
  document.getElementById(findingTitleId(number)) ??
  document.getElementById(findingsHeadingId)

export const findingLabel = (finding: Finding | undefined, number: number) =>
  `#${number} ${finding?.title ?? ""}`

export const withFinding = (
  challenge: FullChallenge,
  finding: Finding
): FullChallenge => ({
  ...challenge,
  findings: [
    ...challenge.findings.filter(({ number }) => number !== finding.number),
    finding,
  ].sort((a, b) => a.number - b.number),
})

/** Puts a comment under a finding, or under the challenge itself. */
export function withComment(
  challenge: FullChallenge,
  comment: Comment,
  finding?: number
): FullChallenge {
  if (finding === undefined) {
    return { ...challenge, comments: added(challenge.comments, comment) }
  }
  return {
    ...challenge,
    findings: challenge.findings.map((each) =>
      each.number === finding
        ? { ...each, comments: added(each.comments, comment) }
        : each
    ),
  }
}

/** A refresh may have brought it already. */
const added = (comments: Comment[], comment: Comment) => [
  ...comments.filter(({ id }) => id !== comment.id),
  comment,
]

export const deadEndsOf = (findings: Finding[]) =>
  findings.filter(
    ({ status, verdicts }) =>
      status === "closed" && effectiveVerdict(verdicts)?.reason === "dead_end"
  )

/** Sums up the findings and flags, as the board has them. */
export function forBoard(challenge: FullChallenge): BoardChallenge {
  const { findings } = challenge
  const count = (status: FindingStatus) => withStatus(findings, status).length
  return {
    ...challenge,
    // Only the board knows it, so what it has stays.
    writeup_author: null,
    solver: null,
    solved_at: null,
    findings: {
      open: count("open"),
      confirmed: count("confirmed"),
      closed: count("closed"),
    },
    last_worker: lastWorker(challenge.claims, serverNow()),
    expired_claimants: expiredClaimants(challenge.claims, serverNow()),
    last_finding: notClosed(findings).at(-1) ?? null,
    flags: unsubmittedFlags(challenge.flags),
  }
}

/** Those that the accepted flags build on go first, however far back. */
export function flagPremisesFirst(findings: Finding[], flags: Flag[]) {
  const premises = new Set(
    flags
      .filter(({ status }) => status === "accepted")
      .flatMap(({ based_on }) => based_on)
  )
  // A set also goes over what is added on the way.
  for (const number of premises) {
    const finding = findings.find((each) => each.number === number)
    for (const premise of finding?.based_on ?? []) premises.add(premise)
  }
  return [
    ...findings.filter(({ number }) => premises.has(number)),
    ...findings.filter(({ number }) => !premises.has(number)),
  ]
}

/** The findings that build on this one. */
export const followersOf = ({ number }: Finding, findings: Finding[]) =>
  findings.filter(({ based_on }) => based_on.includes(number))

export const withStatus = (findings: Finding[], wanted: FindingStatus) =>
  findings.filter(({ status }) => status === wanted)

/** Those that are still worth reading when nobody asks for a status. */
export const notClosed = (findings: Finding[]) =>
  findings.filter(({ status }) => status !== "closed")

/** The one that gave the finding its status. Unset for a finding that has none. */
export const effectiveVerdict = (verdicts: Verdict[]) =>
  verdicts.findLast(({ undone_at }) => !undone_at)

export function describeVerdict(
  { status, reason, duplicate_of }: Verdict,
  previous: Verdict | undefined,
  text: Text
) {
  if (status === "confirmed") return text.findingStatuses.confirmed
  if (duplicate_of !== null) return text.duplicateOf(`#${duplicate_of}`)
  if (reason) return text.closeReasons[reason]
  return previous?.status === "confirmed" ? text.overturned : text.reopened
}

/** The button of a finding that opens a form, once the form is closed. */
export const findingAction = (number: number, action: string) =>
  document.querySelector<HTMLElement>(
    `#${findingElementId(number)} [data-action~="${action}"]`
  )
