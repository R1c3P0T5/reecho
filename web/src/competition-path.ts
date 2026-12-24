export const competitionDashboardPath = (id: string) =>
  `/competitions/${id}/dashboard`
export const competitionInformationPath = (id: string) =>
  `/competitions/${id}/information`
export const competitionCTFdPath = (id: string) => `/competitions/${id}/ctfd`
export const editCompetitionCTFdPath = (id: string) =>
  `${competitionCTFdPath(id)}/edit`
