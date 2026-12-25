import { maxWriteupBytes } from "@/api"
import type { writeupEn } from "@/i18n/writeup.en"

export const writeupZhTW: typeof writeupEn = {
  title: "Writeup",
  heading: (challenge) => `${challenge} 的 writeup`,
  none: "還沒有人寫。",
  read: "閱讀",
  version: (version) => `第 ${version} 版`,
  write: "撰寫",
  writeNew: "撰寫 writeup",
  readSaved: "閱讀 writeup",
  missing: "請先寫下內容。",
  present: "已儲存的版本",
  open: "開啟 writeup",
  savedMeanwhile: (name) =>
    `你撰寫期間，${name} 儲存了新版本。你的內容維持原樣。`,
  errors: {
    invalid_writeup: `Writeup 需要有可閱讀的內容，且最多 ${maxWriteupBytes / 1024} KiB。`,
    not_text: "這個檔案不是文字，無法插入內容。",
    challenge_unsolved: "這道題目已不是解出狀態。",
  },
  pasteHint: (keys) =>
    `按 ${keys} 貼上截圖，或拖入檔案。.md 連同圖片資料夾拖入可匯入。`,
  dropNow: "放開以上傳或匯入。",
  import: {
    hasText: "內文已有內容",
    replace: "取代內文",
    append: "附加在後面",
    chooseFiles: "選擇檔案",
    oneDocument: "一次只能匯入一個 .md。",
    unreadable: (name) =>
      `沒有匯入 ${name}：它不是 UTF-8 文字檔，或超過 1 MiB。`,
    skipped: (count) => `內文沒引用的 ${count} 個檔案未上傳。`,
    missing: (count) => `缺少 ${count} 個檔案，拖到這裡補上。`,
  },
  insert: "插入",
  insertNamed: (name) => `插入 ${name}`,
  insertContent: "插入內容",
  insertContentOf: (name) => `插入 ${name} 的內容`,
  showClosed: (count) => `顯示 ${count} 項已關閉的發現`,
  hideClosed: "隱藏已關閉的發現",
  copy: "複製 Markdown",
  versions: "版本紀錄",
  versionOf: (version, latest) =>
    `第 ${version} 版，共 ${latest} 版。這不是目前的版本`,
  current: "目前版本",
  restore: "還原此版本",
  restoring: "還原中…",
  notRestored: "期間出現了新版本，因此沒有還原。看過新版本後再還原。",
  notCopied: "無法複製。原文已在下方選取，請手動複製。",
  list: {
    title: "Writeup",
    download: "下載 zip",
    writer: "撰寫人",
    writerIs: (name) => `撰寫人：${name}`,
    noWriter: "沒有撰寫人",
    writerOf: (challenge, writer) => `${challenge}，${writer}`,
    defaultWriter: "改回預設",
    writerNotChanged: "撰寫人未變更。",
    filters: {
      left_to_me: "待我完成",
      solved_missing: "已解出、未撰寫",
      clients_only: "僅 client 寫過",
    },
    statuses: {
      missing: "未撰寫",
      clients_only: "僅 client 寫過",
      edited: "成員編輯過",
    },
  },
}
