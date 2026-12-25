/** The percent encoded text in the clear, or the text itself if a percent sign in it encodes nothing. */
export function decoded(text: string) {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}
