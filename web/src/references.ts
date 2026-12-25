import type { BoardChallenge, Finding } from "@/api"
import { notClosed } from "@/findings"
import { endsInCode } from "@/markdown-code"
import { visibleText } from "@/visible-text"

export type Reference =
  | { kind: "finding"; finding: Finding }
  | { kind: "challenge"; challenge: BoardChallenge }

/** More than this and the list is no longer quicker than typing on. */
const maxOfKind = 8

// The sign stands where `#3` would become a link, and not after `!`, which would make a link an image.
// A space ends what is typed, so "# " still starts a heading. In a URL the sign starts a fragment.
const typedReference =
  /(?<![\w&/#＃!\\]|:\/\/\S*)[#＃]([^\s#＃@＠[\]()`]{0,32})$/u

/** The reference that is being typed at the caret, and the part of the text that an entry would replace. */
export function referenceAt(text: string, caret: number) {
  const before = text.slice(0, caret)
  const typed = typedReference.exec(before)?.[1]
  if (typed === undefined || endsInCode(before)) return
  // The other digits of a number go with it.
  const rest = /^\d+$/.test(typed)
    ? (/^\d*/.exec(text.slice(caret)) as RegExpExecArray)[0]
    : ""
  return {
    start: caret - typed.length - 1,
    end: caret + rest.length,
    typed,
  }
}

/** Findings by number or title: the typed number first, then those that are not closed. */
function matchingFindings(findings: readonly Finding[], wanted: string) {
  const open = new Set(notClosed([...findings]))
  const rank = (finding: Finding) =>
    String(finding.number) === wanted ? 0 : open.has(finding) ? 1 : 2
  return findings
    .filter(
      ({ number, title }) =>
        String(number).startsWith(wanted) ||
        title.toLowerCase().includes(wanted)
    )
    .sort((a, b) => rank(a) - rank(b) || a.number - b.number)
}

/** Challenges whose name starts with the typed text, then those that only contain it. */
function matchingChallenges(
  challenges: readonly BoardChallenge[],
  wanted: string
) {
  const rank = ({ name }: BoardChallenge) => name.toLowerCase().indexOf(wanted)
  return challenges
    .filter((challenge) => rank(challenge) >= 0)
    .sort(
      (a, b) =>
        Number(rank(a) > 0) - Number(rank(b) > 0) ||
        a.name.localeCompare(b.name)
    )
}

/** The entries of the list, and how many of each kind it leaves out. */
export function matchingReferences(
  findings: readonly Finding[],
  challenges: readonly BoardChallenge[],
  typed: string
) {
  const wanted = typed.toLowerCase()
  const foundFindings = matchingFindings(findings, wanted)
  const foundChallenges = matchingChallenges(challenges, wanted)
  const entries: Reference[] = [
    ...foundFindings
      .slice(0, maxOfKind)
      .map((finding) => ({ kind: "finding" as const, finding })),
    ...foundChallenges
      .slice(0, maxOfKind)
      .map((challenge) => ({ kind: "challenge" as const, challenge })),
  ]
  const leftOut = (found: unknown[]) => Math.max(found.length - maxOfKind, 0)
  return {
    entries,
    leftOut: leftOut(foundFindings) + leftOut(foundChallenges),
  }
}

const emojiJoiner = "\u200D"

/**
 * A name as the text of a link. An escaped `@` mentions nobody, also in its full width form,
 * which has no escape of its own.
 */
function linkText(name: string) {
  return name
    .replace(/\s+/g, " ")
    .trim()
    .split(emojiJoiner)
    .map(visibleText)
    .join(emojiJoiner)
    .replace(/[\\`*[\]<>~&|@]|(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, "\\$&")
    .replaceAll("＠", "\\@")
}

export const writtenReference = (reference: Reference) =>
  reference.kind === "finding"
    ? `#${reference.finding.number}`
    : `[${linkText(reference.challenge.name)}](/challenges/${reference.challenge.id})`

export const isWrittenReference = (reference: Reference, typed: string) =>
  reference.kind === "finding" && String(reference.finding.number) === typed

// The server makes IDs of 12 such characters.
const challengeAddress = /^\/challenges\/([a-z2-7]{12})$/

/** The ID of the challenge that the address of a link names. */
export const referencedChallenge = (address: string) =>
  challengeAddress.exec(address)?.[1]
