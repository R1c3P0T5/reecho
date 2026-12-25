import type { LoginSession } from "@/api"
import { DateTime } from "@/components/date-time"
import { EndSession } from "@/components/end-session"
import { itemId } from "@/hooks/use-item-to-focus"
import { describeDevice } from "@/i18n/describe-device"
import { useText } from "@/i18n/language"

type Props = { session: LoginSession; onEnded: () => Promise<void> }

export function SessionItem({ session, onEnded }: Props) {
  const text = useText()
  return (
    <li
      id={itemId("session", session.id)}
      className="flex items-center justify-between gap-4 py-2"
    >
      <div className="wrap-anywhere">
        <p className="flex flex-wrap gap-x-4">
          <span>{describeDevice(session, text)}</span>
          {session.current && (
            <span className="text-muted-foreground">
              {text.sessions.current}
            </span>
          )}
        </p>
        <div className="flex flex-wrap gap-x-4 text-muted-foreground">
          {session.last_used_at && (
            <p>
              {text.lastUsed} <DateTime>{session.last_used_at}</DateTime>
            </p>
          )}
          <p>
            {text.sessions.loggedIn} <DateTime>{session.created_at}</DateTime>
          </p>
          {session.address && (
            <p>
              {text.systemLog.address} {session.address}
            </p>
          )}
        </div>
      </div>
      {!session.current && <EndSession session={session} onEnded={onEnded} />}
    </li>
  )
}
