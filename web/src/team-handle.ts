export const isSameHandle = (a: string, b: string) =>
  a.toLowerCase() === b.toLowerCase()

export const teamActivityPath = (handle: string) => `/teams/${handle}/activity`

export const teamSettingsPath = (handle: string) => `/teams/${handle}/settings`
