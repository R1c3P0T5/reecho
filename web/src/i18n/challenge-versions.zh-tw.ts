import type { challengeVersionsEn } from "@/i18n/challenge-versions.en"

export const challengeVersionsZhTW: typeof challengeVersionsEn = {
  updates: (count) => `${count} 次更新`,
  sinceSeen: "上次看過後有更新",
  gotIt: "知道了",
  updatesOf: (name) => `${name} 的更新`,
  list: (items) => items.join("、"),
  inSentence: (items) => items.join("、"),
  firstVersion: "最初版本",
  noDifference: "現在已沒有差異。",
  added: "新增",
  removed: "已移除",
  replaced: "已替換",
  nowStored: "已可下載",
  notStored: "尚未下載",
  hintCost: "扣分",
  writtenBefore: (fields) => `撰寫後有變更：${fields}`,
  fields: {
    name: "名稱",
    category: "分類",
    author: "作者",
    description: "敘述",
    connection: "連線資訊",
    hints: "提示",
    files: "檔案",
  },
  files: (count) => `${count} 個檔案`,
}
