import { maxWriteupBytes } from "@/api"
import type { writeupEn } from "@/i18n/writeup.en"

export const writeupZhTW: typeof writeupEn = {
  title: "Writeup",
  heading: (challenge) => `${challenge} 的 writeup`,
  none: "還沒有人寫。",
  read: "閱讀",
  version: (version) => `第 ${version} 版`,
  write: "撰寫",
  missing: "請先寫下內容。",
  present: "已儲存的版本",
  open: "開啟 writeup",
  savedMeanwhile: (name) =>
    `你撰寫期間，${name} 儲存了新版本。你的內容維持原樣。`,
  errors: {
    invalid_writeup: `Writeup 需要有可閱讀的內容，且最多 ${maxWriteupBytes / 1024} KiB。`,
  },
  copy: "複製 Markdown",
  notCopied: "無法複製。原文已在下方選取，請手動複製。",
}
