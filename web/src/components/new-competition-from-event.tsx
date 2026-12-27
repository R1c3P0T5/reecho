import {
  type CompetitionDetails,
  getCTFtimeEvent,
  type ListedCTFtimeEvent,
} from "@/api"
import { CTFtimeEventFacts } from "@/components/ctftime-event-facts"
import { FormatAndWeight } from "@/components/format-and-weight"
import { NewCompetitionForm } from "@/components/new-competition-form"
import { PageForm } from "@/components/page-form"
import { WhenLoaded } from "@/components/when-loaded"
import { useLoaded } from "@/hooks/use-loaded"

type Props = {
  number: string
  /** The event as the list shows it, where the list has it. */
  listed?: ListedCTFtimeEvent
  teamId: string
  /** logoEvent is the event to take the logo of. */
  onSubmit: (details: CompetitionDetails, logoEvent?: number) => Promise<void>
  onCancel: () => void
}

/** Reads the event, then shows the form with its values. */
export function NewCompetitionFromEvent({
  number,
  listed,
  teamId,
  onSubmit,
  onCancel,
}: Props) {
  const { loaded, retry } = useLoaded(getCTFtimeEvent, number)
  return (
    <WhenLoaded loaded={loaded} onRetry={retry}>
      {(event) => (
        <div className="flex flex-col gap-4">
          {listed && (
            <div className="flex flex-col gap-1">
              <FormatAndWeight format={listed.format} weight={listed.weight} />
              <CTFtimeEventFacts event={listed} />
            </div>
          )}
          <PageForm onCancel={onCancel}>
            <NewCompetitionForm
              teamId={teamId}
              offered={event}
              onSubmit={(details) =>
                onSubmit(details, event.has_logo ? event.number : undefined)
              }
            />
          </PageForm>
        </div>
      )}
    </WhenLoaded>
  )
}
