import { ValueChange } from "@/components/value-change"
import { useBoardChallenges } from "@/hooks/use-board-challenges"
import { formatList } from "@/i18n/format-list"
import { useLanguage } from "@/i18n/language"

/** Takes the IDs of the challenges. */
type Props = { from: string[]; to: string[] }

export function LinkedChallengesChange({ from, to }: Props) {
  const { language } = useLanguage()
  const challenges = useBoardChallenges()
  const namesOf = (ids: string[]) =>
    formatList(
      challenges.filter(({ id }) => ids.includes(id)).map(({ name }) => name),
      language
    )
  return <ValueChange from={namesOf(from)} to={namesOf(to)} />
}
