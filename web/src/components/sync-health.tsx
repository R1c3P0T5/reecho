import { CircleAlertIcon, CircleCheckIcon, CircleIcon } from "lucide-react"

import type { CTFdSource } from "@/api"
import { useText } from "@/i18n/language"

/** Tells whether CTFd answers, and what to do when it does not. */
export function SyncHealth({ source }: { source: CTFdSource }) {
  const text = useText()
  const { last_failure, last_success_at } = source
  if (last_failure) {
    return (
      <div className="flex min-w-0 flex-col gap-1">
        <p className="flex items-center gap-2 font-medium text-destructive">
          <CircleAlertIcon className="size-4 shrink-0" aria-hidden="true" />
          {text.ctfd.failing}
        </p>
        <p className="text-pretty">
          {text.errors[`platform_${last_failure.reason}`]}
        </p>
      </div>
    )
  }
  const Icon = last_success_at ? CircleCheckIcon : CircleIcon
  return (
    <p className="flex items-center gap-2 font-medium">
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      {last_success_at ? text.ctfd.healthy : text.ctfd.untried}
    </p>
  )
}
