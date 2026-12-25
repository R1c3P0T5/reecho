import type { RequestError } from "@/api"
import { describeFailure } from "@/i18n/describe-failure"
import type { Text } from "@/i18n/en"

export function describeUploadFailure(failure: RequestError, text: Text) {
  const { status, code } = failure
  if (status === undefined) return text.attachments.connectionLost
  if (code === "file_unreadable") return text.attachments.unreadable
  if (code === "folder_upload") return text.attachments.folder
  if (code === "not_found") return text.challengeGone
  return describeFailure(failure, text)
}
