/** The server's rule for the name of a team in web addresses. */
export const isTeamHandle = (text: string) =>
  /^[\w.-]{1,32}$/.test(text) && text !== "." && text !== ".."

export const isSameHandle = (a: string, b: string) =>
  a.toLowerCase() === b.toLowerCase()

export const teamSettingsPath = (handle: string) => `/teams/${handle}/settings`
