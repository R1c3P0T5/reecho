import type { BoardCompetition } from "@/api"
import { UntrustedText } from "@/components/untrusted-text"
import { useCompetitionClock } from "@/hooks/use-competition-clock"

/** Its lines break as in an open sidebar at any width, so that nothing below moves when it opens. */
export function CurrentCompetition({
  competition,
}: {
  competition: BoardCompetition
}) {
  const clock = useCompetitionClock(competition)
  return (
    <div className="sidebar-open:opacity-100 w-52 px-2.5 opacity-0 transition-opacity in-data-[sidebar=collapsed]:hidden motion-reduce:transition-none max-md:w-auto">
      <h2 className="wrap-anywhere line-clamp-2 font-medium">
        <UntrustedText>{competition.name}</UntrustedText>
      </h2>
      <p className="text-muted-foreground text-xs">{clock}</p>
    </div>
  )
}
