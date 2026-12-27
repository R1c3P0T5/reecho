export const isSameHandle = (a: string, b: string) =>
  a.toLowerCase() === b.toLowerCase()

export const teamPath = (handle: string) => `/teams/${handle}`

export const teamMembersPath = (handle: string) => `/teams/${handle}/members`

export const teamMemberPath = (handle: string, name: string) =>
  `${teamMembersPath(handle)}/${name}`

/** Names of users differ in more than case. */
export const isSameName = (a: string, b: string) =>
  a.toLowerCase() === b.toLowerCase()

export const teamTokensPath = (handle: string) => `/teams/${handle}/tokens`

export const teamActivityPath = (handle: string) => `/teams/${handle}/activity`

export const teamSettingsPath = (handle: string) => `/teams/${handle}/settings`

export const newCompetitionPath = (handle: string) =>
  `/teams/${handle}/new-competition`
