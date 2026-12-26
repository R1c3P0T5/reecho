import { maxAnnouncementBytes, maxAnnouncementTitleLength } from "@/api"
import type { announcementsEn } from "@/i18n/announcements.en"

export const announcementsZhTW: typeof announcementsEn = {
  title: "公告",
  add: "新增公告",
  edit: "編輯公告",
  editChallenges: "修改相關題目",
  titleField: "標題",
  titleLabel: "標題（選填）",
  text: "公告內容",
  missing: "請輸入公告內容。",
  none: "尚無公告。",
  challenges: "相關題目",
  challengesHint: "公告內容提及的題目會自動連結。",
  syncedChallengesHint: "在此修改後，同步不會再變更相關題目。",
  noSuchChallenge: "沒有符合的題目。",
  unlink: (challenge) => `取消連結 ${challenge}`,
  withdrawn: "已撤回",
  truncated: "內容過長，已截斷。全文請見 CTFd。",
  deleted: "這則公告已被刪除。",
  addAsNew: "新增為新公告",
  deletion: {
    title: "刪除這則公告？",
    consequence: "公告會從團隊中永久刪除，無法復原。",
  },
  errors: {
    invalid_announcement: `公告不可空白，且最多 ${maxAnnouncementBytes / 1024} KiB。`,
    invalid_announcement_title: `標題最多 ${maxAnnouncementTitleLength} 個字元，且不能包含控制字元。`,
    announcement_limit_reached: "這場比賽的公告已達上限，請先刪除一則。",
    announcement_managed_by_platform:
      "這則公告由 CTFd 管理，無法在這裡編輯內容或刪除。",
    challenge_not_found: "其中一道題目已不存在。",
  },
}
