import type { Text } from "@/i18n/en"

export const ctftimeZhTW: Text["ctftime"] = {
  event: "CTFtime 活動",
  eventHint: "活動頁面的網址或編號。",
  import: "匯入",
  importing: "匯入中",
  choicesTitle: "CTFtime 的資料",
  fill: "填入",
  nothingNew: "表單內容與 CTFtime 相同。",
  filter: "搜尋或貼上 CTFtime 網址",
  byHand: "手動填寫",
  events: "CTFtime 活動",
  eventNumber: (number) => `CTFtime 活動 ${number}`,
  none: "CTFtime 上沒有進行中或即將開始的活動。",
  noMatch: "沒有符合的活動。",
  hasWeight: "有權重",
  noWeighted: "沒有符合且有權重的活動。",
  added: "已建立",
  online: "線上",
  onsite: "實體",
  onsiteAt: (location) => `實體：${location}`,
  weight: "權重",
  teams: (count) => `${count} 隊報名`,
  errors: {
    invalid_ctftime_event:
      "請輸入活動頁面的網址（例如 https://ctftime.org/event/1234）或編號。",
    ctftime_event_not_found: "CTFtime 沒有這個編號的活動。",
    ctftime_unreadable: "無法讀取 CTFtime 的回應。",
    ctftime_unreachable: "無法連線到 CTFtime，請稍後再試。",
    ctftime_logo_unavailable: "無法使用 CTFtime 的 logo。",
  },
}
