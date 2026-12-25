import { useParams } from "react-router"

import type { User } from "@/api"
import { CompetitionFrame } from "@/components/competition-frame"
import { CompetitionInformationContent } from "@/components/competition-information-content"
import { useCompetitionInformation } from "@/hooks/use-competition-information"

type Props = { user: User; onLeave: () => void }

export function CompetitionInformationPage({ user, onLeave }: Props) {
  const { competition: id = "" } = useParams()
  const control = useCompetitionInformation(id)
  return (
    <CompetitionFrame
      user={user}
      onLeave={onLeave}
      loaded={control.loaded}
      onRetry={control.retry}
    >
      {({ competition }) => (
        <CompetitionInformationContent
          key={competition.id}
          competition={competition}
          control={control}
        />
      )}
    </CompetitionFrame>
  )
}
