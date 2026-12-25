import type { BackgroundJob } from "@/api"
import { DateTime } from "@/components/date-time"
import { SettingsSection } from "@/components/settings-section"
import { useText } from "@/i18n/language"

export function BackgroundJobs({ jobs }: { jobs: BackgroundJob[] }) {
  const text = useText().systemStatus
  return (
    <SettingsSection title={text.jobsTitle}>
      <ul className="flex flex-col gap-1.5">
        {jobs.map(({ name, stopped, last_run_at }) => (
          <li key={name} className="flex flex-wrap items-baseline gap-x-3">
            <span>{text.jobs[name] ?? name}</span>
            <span className={stopped ? "text-destructive" : undefined}>
              {stopped ? text.stopped : text.running}
            </span>
            {last_run_at && (
              <span className="text-muted-foreground">
                {text.lastRun} <DateTime>{last_run_at}</DateTime>
              </span>
            )}
          </li>
        ))}
      </ul>
    </SettingsSection>
  )
}
