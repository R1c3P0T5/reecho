import { getWriteupsDue, type WriteupDue } from "@/api"
import { TitledSection } from "@/components/titled-section"
import { WhenLoaded } from "@/components/when-loaded"
import { WriteupsDueList } from "@/components/writeups-due-list"
import { useLoaded } from "@/hooks/use-loaded"
import { useAnyTeamEvents } from "@/hooks/use-team-events"
import { useText } from "@/i18n/language"

const writeupEvents = [
  "writeup_updated",
  "writeup_completed",
  "writeup_reopened",
  "writeup_author_changed",
  "challenge_updated",
  "challenge_moved",
  "challenge_deleted",
  "points_changed",
  "flag_added",
  "flag_judged",
  "solvers_changed",
  "platform_account_changed",
  "competition_changed",
] as const

type Props = { teamOf: (due: WriteupDue) => string | undefined }

/** Shown only while the user has a writeup to write. */
export function WriteupsDue({ teamOf }: Props) {
  const text = useText()
  const { loaded, refresh, retry } = useLoaded(getWriteupsDue, undefined)
  useAnyTeamEvents(writeupEvents, refresh)
  if (loaded.state === "loading") return null
  if (loaded.state === "loaded" && loaded.value.length === 0) return null
  return (
    <TitledSection
      title={text.writeupsDue}
      count={loaded.state === "loaded" ? loaded.value.length : undefined}
    >
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {(due) => <WriteupsDueList due={due} teamOf={teamOf} />}
      </WhenLoaded>
    </TitledSection>
  )
}
