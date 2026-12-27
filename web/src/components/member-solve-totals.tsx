import type { MemberCompetition } from "@/api"
import { CategoryCounts } from "@/components/category-counts"
import { TitledSection } from "@/components/titled-section"
import { useText } from "@/i18n/language"

/** What a member solved in all competitions. The competitions are the newest first. */
export function MemberSolveTotals({
  competitions,
}: {
  competitions: MemberCompetition[]
}) {
  const text = useText()
  const solved = competitions.flatMap(({ solved }) => solved)
  if (solved.length === 0) return null
  return (
    <TitledSection
      title={text.memberPage.solvedByCategory}
      count={solved.length}
    >
      <CategoryCounts solves={solved} className="border-b py-2" />
    </TitledSection>
  )
}
