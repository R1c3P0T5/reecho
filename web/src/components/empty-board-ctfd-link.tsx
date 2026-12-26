import { competitionPath } from "@/competition-path"
import { ButtonLink } from "@/components/button-link"
import { useCompetition } from "@/hooks/use-competition"
import { useCTFdOverview } from "@/hooks/use-ctfd-overview"
import { useText } from "@/i18n/language"

/** Offers a captain the CTFd of a board without challenges. */
export function EmptyBoardCTFdLink() {
  const text = useText().ctfd
  const { competition } = useCompetition()
  const { loaded } = useCTFdOverview(competition.id, competition.team)
  if (loaded.state !== "loaded") return null
  // One can be connected before the organizers show any challenge.
  return loaded.value.connection ? (
    <ButtonLink to={competitionPath(competition, "connection")}>
      {text.title}
    </ButtonLink>
  ) : (
    <ButtonLink to={competitionPath(competition, "connection/edit")}>
      {text.none.connect}
    </ButtonLink>
  )
}
