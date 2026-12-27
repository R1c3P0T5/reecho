import { type MouseEvent, useState } from "react"
import { useLocation, useNavigate, useSearchParams } from "react-router"

import {
  type CompetitionDetails,
  createCompetition,
  getCTFtimeEvents,
  type Membership,
  setCompetitionCTFtimeLogo,
} from "@/api"
import { BackLink } from "@/components/back-link"
import { ctftimeEventLinkId } from "@/components/ctftime-event-link"
import {
  byHandLinkId,
  CTFtimeEventPicker,
} from "@/components/ctftime-event-picker"
import { NewCompetitionForm } from "@/components/new-competition-form"
import { NewCompetitionFromEvent } from "@/components/new-competition-from-event"
import { PageForm } from "@/components/page-form"
import { TeamPageHeading } from "@/components/team-page-heading"
import { itemId } from "@/hooks/use-item-to-focus"
import { useLoaded } from "@/hooks/use-loaded"
import { useText } from "@/i18n/language"
import { teamPath } from "@/team-handle"

/** Chooses a CTFtime event or none, then asks for the competition. The address names the step. */
export function NewCompetitionPage({ team }: { team: Membership }) {
  const text = useText()
  const navigate = useNavigate()
  const fromList = useLocation().state?.fromList === true
  const [params] = useSearchParams()
  const event = params.get("event")
  const isManual = params.has("manual")
  const isForm = event !== null || isManual
  const events = useLoaded(getCTFtimeEvents, team.id)
  // The filters and the place of the focus outlast the step of the form.
  const [filter, setFilter] = useState("")
  const [weightedOnly, setWeightedOnly] = useState(false)
  const [focusId, setFocusId] = useState<string>()
  const left = event !== null ? ctftimeEventLinkId(Number(event)) : byHandLinkId
  if (isForm && focusId !== left) setFocusId(left)

  const listed =
    events.loaded.state === "loaded"
      ? events.loaded.value.find(({ number }) => String(number) === event)
      : undefined

  async function create(details: CompetitionDetails, logoEvent?: number) {
    const { id } = await createCompetition(team.id, details)
    if (logoEvent !== undefined) {
      // Not awaited: CTFtime can be slow. After a failure the card has no logo, which the edit form can give it.
      setCompetitionCTFtimeLogo(id, logoEvent).catch(() => {})
    }
    await navigate(teamPath(team.handle), {
      replace: true,
      state: { created: itemId("competition", id) },
    })
  }

  // Back, not a new visit, so that the browser does not return to the form.
  function showList() {
    if (fromList) navigate(-1)
    else navigate({ search: "" }, { replace: true })
  }

  function followBack(click: MouseEvent) {
    // A click that opens a new tab keeps doing so.
    if (click.metaKey || click.ctrlKey || click.shiftKey) return
    click.preventDefault()
    showList()
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        {isForm && (
          <BackLink to={{ search: "" }} onClick={followBack}>
            {text.ctftime.events}
          </BackLink>
        )}
        <TeamPageHeading title={text.newCompetition} team={team} />
      </div>
      {!isForm && (
        <CTFtimeEventPicker
          teamId={team.id}
          events={events.loaded}
          onRetry={events.retry}
          filter={filter}
          onFilterChange={setFilter}
          weightedOnly={weightedOnly}
          onWeightedOnlyChange={setWeightedOnly}
          focusId={focusId}
        />
      )}
      {event !== null && (
        <div className="max-w-2xl">
          <NewCompetitionFromEvent
            key={event}
            number={event}
            listed={listed}
            teamId={team.id}
            onSubmit={create}
            onCancel={showList}
          />
        </div>
      )}
      {isManual && event === null && (
        <div className="max-w-2xl">
          <PageForm onCancel={showList}>
            <NewCompetitionForm teamId={team.id} onSubmit={create} />
          </PageForm>
        </div>
      )}
    </div>
  )
}
