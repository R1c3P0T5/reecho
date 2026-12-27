import { cn } from "cn"
import { PencilIcon } from "lucide-react"
import { useId, useState } from "react"
import { useNavigate } from "react-router"

import type { FullCompetition } from "@/api"
import { changesCompetition } from "@/board-events"
import { CompetitionFacts, hasFacts } from "@/components/competition-facts"
import { CompetitionLinks, hasLinks } from "@/components/competition-links"
import { CompetitionLogo } from "@/components/competition-logo"
import { DeleteCompetition } from "@/components/delete-competition"
import { EditCompetition } from "@/components/edit-competition"
import { FlagFormat } from "@/components/flag-format"
import { InPlaceForm } from "@/components/in-place-form"
import { Markdown } from "@/components/markdown"
import { PageContent } from "@/components/page-content"
import { PageHeading } from "@/components/page-heading"
import { RefreshFailure } from "@/components/refresh-failure"
import { SettingsSection } from "@/components/settings-section"
import { TitledSection } from "@/components/titled-section"
import { Button } from "@/components/ui/button"
import { UntrustedText } from "@/components/untrusted-text"
import type { CompetitionInformationControl } from "@/hooks/use-competition-information"
import { useMatchingTeamEvents } from "@/hooks/use-team-events"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"
import { sessionUser } from "@/session-user"
import { teamPath } from "@/team-handle"

type Props = {
  competition: FullCompetition
  control: CompetitionInformationControl
}

/** What team mates look up about a competition. */
export function CompetitionInformationContent({ competition, control }: Props) {
  const text = useText()
  const { isDeleted, refreshFailure, refresh } = control
  useMatchingTeamEvents(
    competition.team,
    (event) => changesCompetition(event, competition.id),
    refresh
  )

  const { name, flag_format, description } = competition
  const facts = hasFacts(competition)
  const links = hasLinks(competition)
  const [isEditing, setIsEditing] = useState(false)
  const { isCaptain } = useViewer()
  const navigate = useNavigate()
  const editId = useId()
  const isSplit = Boolean(description) && (facts || links)
  return (
    <PageContent>
      {isDeleted && (
        <p role="alert" className="text-destructive">
          {text.competitionGone}
        </p>
      )}
      {refreshFailure && (
        <RefreshFailure failure={refreshFailure} onRetry={refresh} />
      )}
      {/* The buttons end where the content does. */}
      <header
        className={cn(
          "flex items-start justify-between gap-4",
          !isSplit && "xl:max-w-main"
        )}
      >
        <div className="flex min-w-0 flex-col gap-1">
          <PageHeading>{text.competitionInformation}</PageHeading>
          {!isEditing && (
            // The logo goes below the name where both do not fit.
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <p className="wrap-anywhere min-w-0 text-muted-foreground">
                <UntrustedText>{name}</UntrustedText>
              </p>
              <CompetitionLogo
                competition={competition}
                className="h-10 max-w-30 items-center"
              />
            </div>
          )}
        </div>
        {!isEditing && (
          <fieldset disabled={isDeleted}>
            <Button
              id={editId}
              variant="secondary"
              onClick={() => setIsEditing(true)}
            >
              <PencilIcon data-icon="inline-start" />
              {text.edit}
            </Button>
          </fieldset>
        )}
      </header>
      {isEditing ? (
        <InPlaceForm
          label={text.editCompetition}
          onClose={() => setIsEditing(false)}
          elementToFocus={() => document.getElementById(editId)}
          className="max-w-2xl xl:max-w-none"
        >
          <EditCompetition
            competition={competition}
            onSave={control.edit}
            onLogoChange={control.changeLogo}
            onDone={() => setIsEditing(false)}
          />
        </InPlaceForm>
      ) : (
        <div
          className={
            isSplit ? "page-split xl:grid-rows-[auto_1fr]" : "page-main"
          }
        >
          {flag_format && <FlagFormat format={flag_format} />}
          {(facts || links) && (
            <div
              className={cn(
                "flex min-w-0 flex-col gap-8",
                isSplit && "xl:col-start-2 xl:row-span-2 xl:row-start-1"
              )}
            >
              {facts && <CompetitionFacts competition={competition} />}
              {links && <CompetitionLinks competition={competition} />}
            </div>
          )}
          {/* Last, because it can be long. */}
          {description && (
            <TitledSection title={text.competitionDescription}>
              <div className="pt-3">
                <Markdown headingsBelow={2}>{description}</Markdown>
              </div>
            </TitledSection>
          )}
          {!flag_format && !facts && !links && !description && (
            <p className="text-muted-foreground">
              {text.noCompetitionInformation}
            </p>
          )}
        </div>
      )}
      {!isEditing && isCaptain && (
        <div className="page-main">
          <SettingsSection title={text.deleteCompetition.action}>
            <p className="text-pretty text-muted-foreground">
              {text.deleteCompetition.effect}
            </p>
            <fieldset disabled={isDeleted}>
              <DeleteCompetition
                competition={competition}
                onDeleted={() =>
                  navigate(teamPageOf(competition), { replace: true })
                }
              />
            </fieldset>
          </SettingsSection>
        </div>
      )}
    </PageContent>
  )
}

/** The start page for a team that the user is not known to be in. */
function teamPageOf({ team }: FullCompetition) {
  const handle = sessionUser()?.teams.find(({ id }) => id === team)?.handle
  return handle ? teamPath(handle) : "/"
}
