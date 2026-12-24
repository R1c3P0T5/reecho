import { getSystemLog } from "@/api"
import { PageHeading } from "@/components/page-heading"
import { SystemEvents } from "@/components/system-events"
import { WhenLoaded } from "@/components/when-loaded"
import { useLoaded } from "@/hooks/use-loaded"
import { useText } from "@/i18n/language"

/** Shows administrators what happened to the accounts. */
export function SystemLogPage() {
  const text = useText().systemLog
  const { loaded, retry } = useLoaded(getSystemLog, undefined)
  return (
    <div className="page-main">
      <div className="flex flex-col gap-1">
        <PageHeading>{text.title}</PageHeading>
        <p className="text-pretty text-muted-foreground">{text.detail}</p>
      </div>
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {(newest) => <SystemEvents newest={newest} />}
      </WhenLoaded>
    </div>
  )
}
