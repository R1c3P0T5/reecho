import type { MemberCompetition } from "@/api"
import { MemberCompetitionItem } from "@/components/member-competition-item"
import { TitledSection } from "@/components/titled-section"
import { useText } from "@/i18n/language"

/** The competitions in which a member took part, the newest first and open. */
export function MemberCompetitions({
  competitions,
}: {
  competitions: MemberCompetition[]
}) {
  const text = useText()
  return (
    <TitledSection
      title={text.memberPage.competitions}
      count={competitions.length || undefined}
    >
      {competitions.length === 0 ? (
        <p className="py-2 text-muted-foreground">{text.noCards}</p>
      ) : (
        <ul className="divide-y border-b">
          {competitions.map((competition, index) => (
            <MemberCompetitionItem
              key={competition.id}
              competition={competition}
              openAtFirst={index === 0}
            />
          ))}
        </ul>
      )}
    </TitledSection>
  )
}
