import type { attachmentsEn } from "@/i18n/attachments.en"

export const attachmentsZhTW: typeof attachmentsEn = {
  titles: { challenge: "題目檔案", team: "團隊檔案" },
  none: {
    challenge: "沒有主辦方提供的檔案。",
    team: "團隊還沒有上傳檔案。",
  },
  download: "下載",
  downloadNamed: (name, version) => `下載 ${name} 第 ${version} 版`,
  versions: (count) => `${count} 個版本`,
  versionNumber: (version) => `第 ${version} 版`,
  copyHash: (name, version) => `複製 ${name} 第 ${version} 版的 SHA-256`,
  hashNotCopied: "無法複製。雜湊值已選取，請手動複製。",
  ctfdTitle: "CTFd 上列出的檔案",
  ctfdNames: "這裡只有檔名，請到 CTFd 下載；有下載按鈕的檔案已存在這裡。",
}
