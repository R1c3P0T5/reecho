export const isSameHandle = (a: string, b: string) =>
  a.toLowerCase() === b.toLowerCase()

export const teamSettingsPath = (handle: string) => `/teams/${handle}/settings`
