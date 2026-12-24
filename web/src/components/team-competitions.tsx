import { getCompetitions, type Membership } from "@/api"
import { CompetitionItem } from "@/components/competition-item"
import { UntrustedText } from "@/components/untrusted-text"
import { WhenLoaded } from "@/components/when-loaded"
import { itemId } from "@/hooks/use-item-to-focus"
import { useLoaded } from "@/hooks/use-loaded"
import { useText } from "@/i18n/language"

export function TeamCompetitions({ team }: { team: Membership }) {
  const text = useText()
  const headingId = itemId("team", team.id)
  const { loaded, retry } = useLoaded(getCompetitions, team.id)

  return (
    <section
      aria-labelledby={headingId}
      className="flex max-w-240 flex-col gap-2"
    >
      <h2
        id={headingId}
        tabIndex={-1}
        className="wrap-anywhere font-medium outline-none"
      >
        <UntrustedText>{team.name}</UntrustedText>
      </h2>
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {(competitions) =>
          competitions.length > 0 ? (
            <ul className="divide-y border-y">
              {competitions.map((competition) => (
                <CompetitionItem
                  key={competition.id}
                  competition={competition}
                />
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">{text.noCompetitions}</p>
          )
        }
      </WhenLoaded>
    </section>
  )
}
