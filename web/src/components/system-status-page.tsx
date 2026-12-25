import { useEffect } from "react"

import { BackgroundJobs } from "@/components/background-jobs"
import { PageHeading } from "@/components/page-heading"
import { RecentLogLines } from "@/components/recent-log-lines"
import { RefreshFailure } from "@/components/refresh-failure"
import { ServerFacts } from "@/components/server-facts"
import { SystemProblems } from "@/components/system-problems"
import { WhenLoaded } from "@/components/when-loaded"
import { useLoaded } from "@/hooks/use-loaded"
import { useText } from "@/i18n/language"
import { loadSystemStatus } from "@/system-status"

/** Shows administrators what is wrong with the server, and how it runs. */
export function SystemStatusPage() {
  const text = useText().systemStatus
  const { loaded, refreshFailure, refresh, retry } = useLoaded(
    loadSystemStatus,
    undefined
  )
  useEffect(() => {
    const whenShown = () => {
      if (document.visibilityState === "visible") refresh()
    }
    document.addEventListener("visibilitychange", whenShown)
    return () => document.removeEventListener("visibilitychange", whenShown)
  }, [refresh])

  return (
    <div className="page-main">
      <div className="flex flex-col gap-1">
        <PageHeading>{text.title}</PageHeading>
        <p className="text-pretty text-muted-foreground">{text.detail}</p>
      </div>
      {refreshFailure && (
        <RefreshFailure failure={refreshFailure} onRetry={refresh} />
      )}
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {(status) => (
          <div className="flex flex-col gap-8">
            <SystemProblems status={status} />
            <ServerFacts status={status} />
            <BackgroundJobs jobs={status.jobs} />
            <RecentLogLines lines={status.log} />
          </div>
        )}
      </WhenLoaded>
    </div>
  )
}
