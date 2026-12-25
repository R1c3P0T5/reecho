import { CompetitionInformationContent } from "@/components/competition-information-content"
import { WhenPageLoaded } from "@/components/when-page-loaded"
import { useCompetition } from "@/hooks/use-competition"
import { useCompetitionInformation } from "@/hooks/use-competition-information"

export function CompetitionInformationPage() {
  const { competition } = useCompetition()
  const control = useCompetitionInformation(competition.id)
  return (
    <WhenPageLoaded loaded={control.loaded} onRetry={control.retry}>
      {(competition) => (
        <CompetitionInformationContent
          competition={competition}
          control={control}
        />
      )}
    </WhenPageLoaded>
  )
}
