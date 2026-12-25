import { useParams } from "react-router"

import { CompetitionInformationContent } from "@/components/competition-information-content"
import { WhenPageLoaded } from "@/components/when-page-loaded"
import { useCompetitionInformation } from "@/hooks/use-competition-information"

export function CompetitionInformationPage() {
  const { competition: id = "" } = useParams()
  const control = useCompetitionInformation(id)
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
