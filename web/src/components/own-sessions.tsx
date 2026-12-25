import { useEffect } from "react"

import { getSessions } from "@/api"
import { EndOtherSessions } from "@/components/end-other-sessions"
import { RefreshFailure } from "@/components/refresh-failure"
import { SessionItem } from "@/components/session-item"
import { SettingsSection } from "@/components/settings-section"
import { WhenLoaded } from "@/components/when-loaded"
import { sessionsHeadingId } from "@/hooks/use-item-to-focus"
import { useLoaded } from "@/hooks/use-loaded"
import { useText } from "@/i18n/language"

export function OwnSessions() {
  const text = useText()
  const { loaded, refreshFailure, reload, refresh, retry } = useLoaded(
    getSessions,
    undefined
  )
  // No event tells of a login elsewhere.
  useEffect(() => {
    addEventListener("focus", refresh)
    return () => removeEventListener("focus", refresh)
  }, [refresh])
  const others =
    loaded.state === "loaded"
      ? loaded.value.filter((session) => !session.current).length
      : 0

  return (
    <SettingsSection
      title={text.sessions.title}
      headingId={sessionsHeadingId}
      action={
        others > 0 && <EndOtherSessions count={others} onEnded={reload} />
      }
    >
      {refreshFailure && (
        <RefreshFailure failure={refreshFailure} onRetry={refresh} />
      )}
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {(sessions) => (
          <>
            <ul className="divide-y border-y">
              {sessions.map((session) => (
                <SessionItem
                  key={session.id}
                  session={session}
                  onEnded={reload}
                />
              ))}
            </ul>
            {others === 0 && (
              <p className="text-pretty text-muted-foreground">
                {text.sessions.noOthers}
              </p>
            )}
          </>
        )}
      </WhenLoaded>
    </SettingsSection>
  )
}
