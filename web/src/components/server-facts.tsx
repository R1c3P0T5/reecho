import type { ReactNode } from "react"

import type { SystemStatus } from "@/api"
import { DateTime } from "@/components/date-time"
import { SettingsSection } from "@/components/settings-section"
import { formatSize } from "@/i18n/format-size"
import { useLanguage, useText } from "@/i18n/language"

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_minmax(0,1fr)] gap-x-3">
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="wrap-anywhere min-w-0 tabular-nums">{children}</dd>
    </div>
  )
}

export function ServerFacts({ status }: { status: SystemStatus }) {
  const text = useText().systemStatus
  const { language } = useLanguage()
  const size = (bytes: number) => formatSize(bytes, language)
  const known = (bytes: number | null) =>
    bytes === null ? text.unknown : size(bytes)
  const { disk, flags, last_backup_at } = status
  return (
    <SettingsSection title={text.server}>
      <dl className="flex flex-col gap-1.5">
        <Fact name={text.version}>{status.version}</Fact>
        <Fact name={text.startedAt}>
          <DateTime>{status.started_at}</DateTime>
        </Fact>
        <Fact name={text.flags}>
          <ul className="font-mono supporting-text">
            {flags.map(({ name, value }) => (
              <li key={name}>
                --{name}={value}
              </li>
            ))}
          </ul>
        </Fact>
        <Fact name={text.disk}>
          {disk ? text.diskOf(size(disk.free), size(disk.total)) : text.unknown}
        </Fact>
        <Fact name={text.database}>{known(status.database_bytes)}</Fact>
        <Fact name={text.files}>{known(status.file_bytes)}</Fact>
        <Fact name={text.lastBackup}>
          {last_backup_at ? <DateTime>{last_backup_at}</DateTime> : text.never}
        </Fact>
      </dl>
    </SettingsSection>
  )
}
