import { minPasswordLength } from "@/api"
import type { Text } from "@/i18n/en"

export const zhTW: Text = {
  loading: "載入中",
  retry: "重試",
  logIn: "登入",
  loggingIn: "登入中",
  logInTo: (host) => `登入 ${host}`,
  logOut: "登出",
  logOutFailed: "無法登出。",
  sessionEnded: "登入已失效，請重新登入。",
  sessionFailed: "無法開啟 Reecho",
  name: "名稱",
  nameMissing: "請輸入名稱。",
  passwordMissing: "請輸入密碼。",
  currentPasswordMissing: "請輸入目前的密碼。",
  passwordTooShort: `請使用至少 ${minPasswordLength} 個字元。`,
  password: "密碼",
  currentPassword: "目前的密碼",
  newPassword: "新密碼",
  newPasswordHint: `至少 ${minPasswordLength} 個字元。`,
  show: "顯示",
  hide: "隱藏",
  showPassword: (label) => `顯示${label}`,
  hidePassword: (label) => `隱藏${label}`,
  saving: "儲存中",
  requiredChange: {
    title: "設定新密碼",
    reason: "目前的密碼是臨時密碼，更換後才能繼續。",
    submit: "儲存並繼續",
  },
  noAnswer: (host) => `${host} 沒有回應。請確認 Reecho 正在執行。`,
  unexpectedAnswer: (httpStatus) =>
    `伺服器回應異常，HTTP ${httpStatus}。請查看 Reecho 或 proxy 的記錄。`,
  errors: {
    wrong_credentials: "名稱或密碼錯誤。",
    wrong_password: "目前的密碼錯誤。",
    invalid_password: `密碼太短或太長，請使用至少 ${minPasswordLength} 個字元、最多 1024 位元組。`,
    password_reused: "新密碼不能與目前的密碼相同。",
    too_many_requests: "嘗試次數過多，請等一分鐘再試。",
    busy: "伺服器忙碌中，請稍後再試。",
    forbidden:
      "伺服器將這個請求視為來自其他網站。請確認 proxy 保留了 Host 標頭。",
  },
  close: "關閉",
  menu: "選單",
  openMenu: "開啟選單",
  overview: "總覽",
  account: "帳號",
  accountOf: (user) => `帳號 ${user}`,
  mainNavigation: "主要導覽",
  pageNotFound: {
    title: "找不到頁面",
    detail: "這個網址沒有頁面。",
    home: "前往總覽",
  },
  language: "語言",
  sidebar: {
    label: "側邊欄",
    expanded: "固定展開",
    hover: "游標移入時展開",
    collapsed: "固定收合",
  },
  serverStatus: {
    checking: {
      title: "正在檢查伺服器",
      detail: (host) => `等待 ${host} 回應。`,
    },
    healthy: {
      title: "伺服器運作中",
      detail: (host) => `${host} 已就緒。`,
    },
    failing: {
      title: "伺服器發生問題",
      detail: (httpStatus) =>
        `/healthz 回應 HTTP ${httpStatus}。請查看 Reecho 或 proxy 的記錄。`,
    },
    unreachable: {
      title: "無法連上伺服器",
      detail: (host) => `請確認 Reecho 正在 ${host} 執行。此頁面會持續重試。`,
    },
  },
  theme: { label: "主題", system: "跟隨系統", light: "淺色", dark: "深色" },
}
