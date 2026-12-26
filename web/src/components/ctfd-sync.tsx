import { RefreshCwIcon } from "lucide-react"
import { useState } from "react"

import {
  type BoardCompetition,
  type CTFdSource,
  type CTFdSyncResult,
  syncCTFd,
} from "@/api"
import { AnnouncementsFailure } from "@/components/announcements-failure"
import { DateTime } from "@/components/date-time"
import { FailureMessage } from "@/components/failure-message"
import { NextSync } from "@/components/next-sync"
import { PendingButton } from "@/components/pending-button"
import { SyncHealth } from "@/components/sync-health"
import { TitledSection } from "@/components/titled-section"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"

type Props = {
  source: CTFdSource
  competition: BoardCompetition
  onSynced: () => Promise<void>
}

export function CTFdSync({ source, competition, onSynced }: Props) {
  const text = useText().ctfd
  /** Null when CTFd failed, and unset before a sync from this page. */
  const [result, setResult] = useState<CTFdSyncResult | null>()
  const { submit, failure, pending } = useSubmit<void>(async () => {
    setResult(undefined)
    try {
      setResult(await syncCTFd(competition.id))
    } finally {
      await onSynced()
    }
  })
  /** The source as it was when the failure came in. */
  const [refused, setRefused] = useState({ failure, source })
  if (refused.failure !== failure) setRefused({ failure, source })
  // A later answer of the server can show that the other sync has ended.
  const isOver =
    failure?.code === "platform_sync_running" && refused.source !== source
  const { last_success_at, last_failure, announcements_failure } = source
  return (
    <TitledSection
      title={text.sync}
      action={
        <PendingButton
          variant="outline"
          size="default"
          className="border-input max-md:min-h-10"
          icon={RefreshCwIcon}
          label={text.syncNow}
          pendingLabel={text.syncing}
          pending={pending}
          onClick={() => submit()}
        />
      }
    >
      <div className="flex flex-col gap-4 pt-4">
        <SyncHealth source={source} />
        {announcements_failure && (
          <AnnouncementsFailure reason={announcements_failure} />
        )}
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1">
          <dt className="text-muted-foreground">{text.lastSuccess}</dt>
          <dd>
            {last_success_at ? (
              <DateTime>{last_success_at}</DateTime>
            ) : (
              text.never
            )}
          </dd>
          {last_failure && (
            <>
              <dt className="text-muted-foreground">{text.lastFailure}</dt>
              <dd>
                <DateTime>{last_failure.at}</DateTime>
              </dd>
            </>
          )}
          <dt className="text-muted-foreground">{text.nextSync}</dt>
          <dd>
            <NextSync source={source} competition={competition} />
          </dd>
        </dl>
        <div role="status" className="empty:-mt-4">
          {result !== undefined &&
            !pending &&
            (result
              ? !last_failure && text.result(result)
              : last_failure && text.syncFailed)}
        </div>
        {failure && !pending && !isOver && <FailureMessage failure={failure} />}
      </div>
    </TitledSection>
  )
}
