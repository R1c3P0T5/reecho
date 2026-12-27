import type { Text } from "@/i18n/en"

export const ctftimeZhTW: Text["ctftime"] = {
  event: "CTFtime 活動",
  eventHint: "活動頁面的網址或編號。",
  import: "匯入",
  importing: "匯入中",
  choicesTitle: "CTFtime 的資料",
  fill: "填入",
  nothingNew: "表單內容與 CTFtime 相同。",
  errors: {
    invalid_ctftime_event:
      "請輸入活動頁面的網址（例如 https://ctftime.org/event/1234）或編號。",
    ctftime_event_not_found: "CTFtime 沒有這個編號的活動。",
    ctftime_unreadable: "無法讀取 CTFtime 的回應。",
    ctftime_unreachable: "無法連線到 CTFtime，請稍後再試。",
  },
}
