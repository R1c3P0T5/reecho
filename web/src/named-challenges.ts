import type { BoardChallenge } from "@/api"

/** A letter, digit or underscore of a script that puts spaces between words. */
const wordCharacter =
  "(?![\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Hangul}])[\\p{L}\\p{N}_]"

const isWordCharacter = new RegExp(`^${wordCharacter}$`, "u")

/** Such as "login", which a text can hold without meaning the challenge. */
const isOrdinaryWord = (name: string) => /^[A-Z]?[a-z]+$/.test(name)

const normalized = (text: string) => text.normalize("NFKC")

const escaped = (text: string) => text.replace(/[\^$\\.*+?()[\]{}|/]/g, "\\$&")

/** Matches the name as whole words. An ordinary word must also have the same case. */
function patternOf(name: string) {
  const characters = [...name]
  const before = isWordCharacter.test(characters[0])
    ? `(?<!${wordCharacter})`
    : ""
  const after = isWordCharacter.test(characters[characters.length - 1])
    ? `(?!${wordCharacter})`
    : ""
  const words = name.split(/\s+/).map(escaped).join("\\s+")
  return new RegExp(before + words + after, isOrdinaryWord(name) ? "gu" : "giu")
}

/** A name such as "?" or "A" appears in any text. */
const isDistinct = (name: string) =>
  [...name].length > 1 && /[\p{L}\p{N}]/u.test(name)

/** Gives the IDs of the challenges that a text names, where "Baby pwn 2" does not name "Baby pwn". */
export function namedChallenges(
  text: string,
  challenges: readonly BoardChallenge[]
) {
  const names = [
    ...new Set(challenges.map(({ name }) => normalized(name).trim())),
  ]
    .filter(isDistinct)
    .sort((a, b) => b.length - a.length)
  const found = new Set<string>()
  let rest = normalized(text)
  for (const name of names) {
    const left = rest.replace(patternOf(name), "\n")
    if (left === rest) continue
    found.add(name)
    // Another name can differ only in case.
    if (!names.some((other) => other !== name && isSameWord(other, name))) {
      rest = left
    }
  }
  return challenges
    .filter(({ name }) => found.has(normalized(name).trim()))
    .map(({ id }) => id)
}

const isSameWord = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
