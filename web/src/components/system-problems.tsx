import type { SystemStatus } from "@/api"
import { SettingsSection } from "@/components/settings-section"
import { SystemProblem } from "@/components/system-problem"
import { useText } from "@/i18n/language"

export function SystemProblems({ status }: { status: SystemStatus }) {
  const { problems, disk } = status
  const text = useText().systemStatus
  return (
    <SettingsSection title={text.problems}>
      {problems.length === 0 ? (
        <p className="text-muted-foreground">{text.noProblems}</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-md border">
          {problems.map((problem) => (
            <SystemProblem
              key={`${problem.type} ${problem.team} ${problem.reason}`}
              problem={problem}
              disk={disk}
            />
          ))}
        </ul>
      )}
    </SettingsSection>
  )
}
