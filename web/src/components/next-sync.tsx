import type { BoardCompetition, CTFdSource } from "@/api"
import { DateTime } from "@/components/date-time"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"
import { nextSyncOf } from "@/next-sync"

type Props = { source: CTFdSource; competition: BoardCompetition }

export function NextSync({ source, competition }: Props) {
  const text = useText().ctfd
  const next = nextSyncOf(source, competition, useNow())
  if (next.state === "planned") return <DateTime>{next.at}</DateTime>
  return text.next[next.state]
}
