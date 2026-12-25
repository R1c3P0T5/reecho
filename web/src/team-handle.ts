export const isSameHandle = (a: string, b: string) =>
  a.toLowerCase() === b.toLowerCase()

export const teamPath = (handle: string) => `/teams/${handle}`

export const teamMembersPath = (handle: string) => `/teams/${handle}/members`

export const teamTokensPath = (handle: string) => `/teams/${handle}/tokens`

export const teamActivityPath = (handle: string) => `/teams/${handle}/activity`

export const teamSettingsPath = (handle: string) => `/teams/${handle}/settings`
