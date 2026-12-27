/** As the server stores it: without the @, in lower case. */
export const readDiscordName = (entered: string) =>
  entered.trim().replace(/^@/, "").toLowerCase()

/** The rules of Discord for user names. */
export const isDiscordName = (name: string) =>
  /^[a-z0-9_.]{2,32}$/.test(name) && !name.includes("..")
