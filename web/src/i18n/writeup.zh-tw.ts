import type { writeupEn } from "@/i18n/writeup.en"

export const writeupZhTW: typeof writeupEn = {
  title: "Writeup",
  heading: (challenge) => `${challenge} 的 writeup`,
  none: "還沒有人寫。",
  read: "閱讀",
  version: (version) => `第 ${version} 版`,
  copy: "複製 Markdown",
  notCopied: "無法複製。原文已在下方選取，請手動複製。",
}
