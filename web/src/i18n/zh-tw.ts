import type { Text } from "@/i18n/en"

export const zhTW: Text = {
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
