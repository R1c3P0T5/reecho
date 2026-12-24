/** The server's rule for handles. */
export const isHandle = (text: string) =>
  /^[\w.-]{1,32}$/.test(text) && text !== "." && text !== ".."
