import { CompetitionInformationContent } from "@/components/competition-information-content"
import { WhenPageLoaded } from "@/components/when-page-loaded"
import { useCompetition } from "@/hooks/use-competition"
import { useCompetitionInformation } from "@/hooks/use-competition-information"
import { useText } from "@/i18n/language"

export function CompetitionInformationPage() {
  const { competition } = useCompetition()
  const control = useCompetitionInformation(competition.id)
  const text = useText()
  return (
    <WhenPageLoaded
      loaded={control.loaded}
      onRetry={control.retry}
      heading={text.competitionInformation}
    >
      {(competition) => (
        <CompetitionInformationContent
          competition={competition}
          control={control}
        />
      )}
    </WhenPageLoaded>
  )
}
