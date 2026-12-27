import { competitionPath } from "@/competition-path"
import { ButtonLink } from "@/components/button-link"
import { MemberWork } from "@/components/member-work"
import { useCompetition } from "@/hooks/use-competition"
import { useText } from "@/i18n/language"

type Props = { userId: string; onLeave: () => void }

/** What a member does and has solved in the competition of the page. */
export function MemberCompetitionSummary({ userId, onLeave }: Props) {
  const text = useText()
  const { competition, board } = useCompetition()
  const solved = board.challenges.filter(
    ({ state, solver }) => state === "solved" && solver?.id === userId
  ).length

  return (
    <>
      <MemberWork userId={userId} onLeave={onLeave} />
      <dl className="flex justify-between gap-2">
        <dt className="text-muted-foreground">{text.memberCard.solved}</dt>
        <dd className="tabular-nums">{solved}</dd>
      </dl>
      <ButtonLink
        to={`${competitionPath(competition)}?member=${userId}`}
        onClick={onLeave}
        size="sm"
        className="self-start"
      >
        {text.memberCard.filterBoard}
      </ButtonLink>
    </>
  )
}
