/** Spells out control and formatting characters, which can hide or reorder text. */
export function visibleText(text: string) {
  return text.replace(/[\p{Cc}\p{Cf}]/gu, (character) => {
    const code = character.codePointAt(0) ?? 0
    return `[U+${code.toString(16).toUpperCase().padStart(4, "0")}]`
  })
}
