import { TriangleAlertIcon } from "lucide-react"

import type { Problem, SystemStatus } from "@/api"
import { UntrustedText } from "@/components/untrusted-text"
import type { Text } from "@/i18n/en"
import { formatSize } from "@/i18n/format-size"
import { type Language, useLanguage, useText } from "@/i18n/language"

/** Gives the cause of a problem and what to do about it. */
function causeAndAction(
  {
    type,
    team = "",
    reason = "internal_error",
    days,
    full,
    count = 0,
  }: Problem,
  disk: SystemStatus["disk"],
  text: Text["systemStatus"],
  language: Language
): [string, string] {
  switch (type) {
    case "low_space":
      return [
        full
          ? text.diskFull
          : text.lowSpace(
              formatSize(disk?.free ?? 0, language),
              formatSize(disk?.reserved ?? 0, language)
            ),
        text.freeSpace,
      ]
    case "unusable_key":
      return [text.unusableKey(count), text.restoreKey]
    case "failing_sync":
      return [
        text.failingSync(team, text.reasons[reason]),
        reason === "internal_error" ? text.readLog : text.askCaptain,
      ]
    case "stopped_job":
      return [text.stoppedJob, text.restart]
    case "no_recent_backup":
      return [
        days === undefined ? text.noBackup : text.oldBackup(days),
        text.runBackup,
      ]
    case "single_administrator":
      return [text.singleAdministrator, text.addAdministrator]
    case "insecure_cookie":
      return [text.insecureCookie, text.useHttps]
  }
}

export function SystemProblem({
  problem,
  disk,
}: {
  problem: Problem
  disk: SystemStatus["disk"]
}) {
  const text = useText().systemStatus
  const { language } = useLanguage()
  const [cause, action] = causeAndAction(problem, disk, text, language)
  return (
    <li className="flex gap-2 px-3 py-2">
      <TriangleAlertIcon
        className="mt-0.5 size-4 shrink-0 text-destructive"
        aria-hidden="true"
      />
      <div className="wrap-anywhere flex min-w-0 flex-col">
        <p className="font-medium">{text.problemTitles[problem.type]}</p>
        <p>
          <UntrustedText>{cause}</UntrustedText>
        </p>
        <p className="text-muted-foreground">{action}</p>
      </div>
    </li>
  )
}
