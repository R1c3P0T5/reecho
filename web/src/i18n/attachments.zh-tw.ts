import {
  maxAttachmentBytes,
  maxAttachmentNameLength,
  maxAttachmentVersions,
  maxTeamAttachmentBytes,
  maxUploadsOfUser,
} from "@/api"
import type { attachmentsEn } from "@/i18n/attachments.en"

const fileLimit = `${maxAttachmentBytes / 1024 ** 2} MiB`
const teamLimit = `${maxTeamAttachmentBytes / 1024 ** 3} GiB`

export const attachmentsZhTW: typeof attachmentsEn = {
  titles: { challenge: "題目檔案", team: "團隊檔案" },
  none: {
    challenge: "沒有主辦方提供的檔案。",
    team: "團隊還沒有上傳檔案。",
  },
  upload: "上傳",
  onSave: "儲存後換成新版本",
  newVersion: "新版本",
  chooseFile: "選擇檔案",
  addFiles: "加入檔案",
  remove: "移除",
  removeNamed: (name: string) => `移除 ${name}`,
  undoNamed: (name: string) => `復原 ${name}`,
  uploadTo: { challenge: "上傳題目檔案", team: "上傳團隊檔案" },
  dropHint: (limit) =>
    `也可以把檔案拖到這裡，每個最大 ${limit}。同名檔案會成為新版本。`,
  dropNow: {
    challenge: "放開以上傳到題目檔案。",
    team: "放開以上傳到團隊檔案。",
  },
  addsVersion: "將成為同名檔案的新版本。",
  waiting: "等待中",
  uploading: (percent) => `上傳中，${percent}%`,
  progressOf: (name) => `${name} 的上傳進度`,
  cancelNamed: (name) => `取消上傳 ${name}`,
  retryNamed: (name) => `重新上傳 ${name}`,
  dismiss: "移除",
  dismissNamed: (name) => `移除 ${name}`,
  unchanged: "沒有新增：內容和目前版本相同。",
  unchangedNamed: (name) => `${name} 沒有新增：內容和目前版本相同。`,
  added: (name, version) =>
    version === 1 ? `已新增 ${name}。` : `已新增 ${name} 第 ${version} 版。`,
  connectionLost: "連線中斷，請重試。",
  unreadable: "這個檔案在選取後已變更或不存在，請重新選擇。",
  folder: "無法上傳資料夾，請先打包成一個檔案。",
  notUploaded: (count) => `${count} 個檔案沒有上傳成功`,
  leave: {
    title: "檔案還在上傳，要離開嗎？",
    consequence: "上傳會繼續，失敗時會通知你。關閉或重新整理分頁則會中斷上傳。",
    stay: "留在此頁",
    leave: "離開",
  },
  errors: {
    file_too_large: `檔案超過 ${fileLimit}。`,
    quota_exceeded: `儲存空間已滿：一個團隊的檔案合計最多 ${teamLimit}。`,
    too_many_attachment_versions: `這道題目的檔案版本已達上限 ${maxAttachmentVersions} 個。`,
    too_many_uploads: `你的帳號已有 ${maxUploadsOfUser} 個上傳正在進行（其他分頁或 agent）。請等其中一個完成再重試。`,
    invalid_attachment_name: `無法儲存這個檔名。請使用 1 到 ${maxAttachmentNameLength} 個字元，不含斜線、反斜線、換行或控制字元。`,
    request_timeout: "上傳停滯或超過一小時，請重試。",
    bad_request: "上傳的內容不完整，請重試。",
    unauthenticated: "登入已失效。請重新登入後再試。",
    internal_server_error: "伺服器無法儲存檔案。請重試，或請管理員查看日誌。",
  },
  download: "下載",
  downloadNamed: (name, version) => `下載 ${name} 第 ${version} 版`,
  versions: (count) => `${count} 個版本`,
  versionNumber: (version) => `第 ${version} 版`,
  copyHash: (name, version) => `複製 ${name} 第 ${version} 版的 SHA-256`,
  hashNotCopied: "無法複製。雜湊值已選取，請手動複製。",
  openCTFd: "開啟 CTFd",
  notStored: {
    // Chinese puts no space between sentences.
    join: (sentences: string[]) => sentences.join(""),
    outdated: (reason: string) => `CTFd 上有較新的版本；${reason}`,
    wasOutdated: (reason: string) => `CTFd 上曾有較新的版本；${reason}`,
    reasons: {
      pending: "尚未下載",
      too_large: `超過 ${fileLimit}`,
      quota_exceeded: `團隊儲存空間已滿（${teamLimit}）`,
      too_many_versions: `版本數已達上限（${maxAttachmentVersions}）`,
      address_not_allowed: "不允許連線的位址",
      download_failed: "下載失敗",
    },
    sync: {
      before: "和 CTFd ",
      link: "同步",
      after: "可下載尚未下載或下載失敗的檔案。",
    },
    upload: "從 CTFd 下載的檔案，可以用相同檔名上傳到這裡。",
    uploadCopy: "手邊有的檔案，可以用相同檔名上傳到這裡。",
    download: "超過上限的檔案只能到 CTFd 下載。",
  },
}
