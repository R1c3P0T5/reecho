import { CircleXIcon, TriangleAlertIcon } from "lucide-react"

import type { LogLine } from "@/api"
import { DateTimeToSecond } from "@/components/date-time"
import { SettingsSection } from "@/components/settings-section"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

export function RecentLogLines({ lines }: { lines: LogLine[] }) {
  const text = useText().systemStatus
  return (
    <SettingsSection title={text.log}>
      <p className="text-pretty supporting-text text-muted-foreground">
        {text.logDetail}
      </p>
      {lines.length === 0 ? (
        <p className="text-muted-foreground">{text.noLines}</p>
      ) : (
        <ul className="flex flex-col divide-y border-y">
          {lines.map(({ at, failed, tag, message, count }, index) => {
            const Icon = failed ? CircleXIcon : TriangleAlertIcon
            return (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: two lines can be alike, and the list holds no state
                key={index}
                className="flex gap-2 py-1.5"
              >
                <Icon
                  className={`mt-0.5 size-4 shrink-0 ${failed ? "text-destructive" : "text-muted-foreground"}`}
                  role="img"
                  aria-label={failed ? text.error : text.warning}
                />
                <div className="wrap-anywhere min-w-0">
                  <p className="supporting-text text-muted-foreground">
                    <DateTimeToSecond>{at}</DateTimeToSecond>
                    {count > 1 && ` × ${count}`}
                  </p>
                  <p className="font-mono supporting-text">
                    {tag && `[${tag}] `}
                    <UntrustedText>{message}</UntrustedText>
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </SettingsSection>
  )
}
