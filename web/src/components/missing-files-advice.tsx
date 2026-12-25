import { Link } from "react-router"

import type { Attachment, FullChallenge, NotStoredReason } from "@/api"
import { competitionPath } from "@/competition-path"
import { CTFdChallengesLink } from "@/components/ctfd-challenges-link"
import { useCompetition } from "@/hooks/use-competition"
import { useText } from "@/i18n/language"

/** A later download can succeed after these without any change. */
const transientReasons: NotStoredReason[] = ["pending", "download_failed"]
/** These refuse an upload of the content too. */
const limitReasons: NotStoredReason[] = [
  "too_large",
  "quota_exceeded",
  "too_many_versions",
]

type Props = {
  challenge: FullChallenge
  /** Those that the page shows. */
  files: Attachment[]
  syncReadsFiles: boolean
}

/** Says once what one can do about the files that are not stored. */
export function MissingFilesAdvice({
  challenge,
  files,
  syncReadsFiles,
}: Props) {
  const text = useText().attachments.notStored
  const { competition } = useCompetition()
  const reasons = files.flatMap((file) => file.not_stored_reason ?? [])
  const canSync =
    syncReadsFiles && reasons.some((each) => transientReasons.includes(each))
  const canUpload = reasons.some((each) => !limitReasons.includes(each))
  // CTFd may not show the files of such a challenge.
  const isHidden =
    challenge.locked || challenge.missing_on_platform_since !== null
  const hasOverLimit = reasons.some((each) => limitReasons.includes(each))
  const sentences = [
    canUpload && (isHidden ? text.uploadCopy : text.upload),
    hasOverLimit && !isHidden && text.download,
  ].filter((sentence) => sentence !== false)
  if (!canSync && sentences.length === 0) return null
  return (
    <div className="flex flex-col gap-1">
      <p className="text-pretty supporting-text text-muted-foreground">
        {canSync && (
          <>
            {text.sync.before}
            <Link
              to={competitionPath(competition, "connection")}
              className="rounded-sm text-foreground underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {text.sync.link}
            </Link>
          </>
        )}
        {text.join(canSync ? [text.sync.after, ...sentences] : sentences)}
      </p>
      {challenge.managed_by === "platform" && !isHidden && (
        <CTFdChallengesLink competitionId={challenge.competition} />
      )}
    </div>
  )
}
