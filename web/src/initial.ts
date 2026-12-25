const graphemes = new Intl.Segmenter()
const letterOrPicture =
  /[\p{L}\p{N}\p{Extended_Pictographic}\p{Regional_Indicator}]/u
const visible = /(?!\p{Default_Ignorable_Code_Point})[\p{L}\p{N}\p{P}\p{S}]/u

/**
 * The character that stands for a name. A name is untrusted: it can start with invisible characters,
 * which are skipped, and one character can be made of several code points.
 */
export function initialOf(name: string) {
  const characters = Array.from(graphemes.segment(name), (part) => part.segment)
  const first =
    characters.find(
      (character) => visible.test(character) && letterOrPicture.test(character)
    ) ?? characters.find((character) => visible.test(character))
  if (!first) return "?"
  // Uppercase of ß or a ligature is two letters.
  const upper = first.toUpperCase()
  const isLatin = /^\p{Script=Latin}/u.test(first)
  return isLatin && upper.length === first.length ? upper : first
}
