import { cn } from "cn"

import type { FullCompetition } from "@/api"
import { changesOwnWork } from "@/board-events"
import { CompetitionFacts, hasFacts } from "@/components/competition-facts"
import { CompetitionLinks, hasLinks } from "@/components/competition-links"
import { EditCompetition } from "@/components/edit-competition"
import { FlagFormat } from "@/components/flag-format"
import { Markdown } from "@/components/markdown"
import { PageContent } from "@/components/page-content"
import { PageHeading } from "@/components/page-heading"
import { RefreshFailure } from "@/components/refresh-failure"
import { TitledSection } from "@/components/titled-section"
import { UntrustedText } from "@/components/untrusted-text"
import type { CompetitionInformationControl } from "@/hooks/use-competition-information"
import { useMatchingTeamEvents } from "@/hooks/use-team-events"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"

type Props = {
  competition: FullCompetition
  control: CompetitionInformationControl
}

/** What team mates look up about a competition. */
export function CompetitionInformationContent({ competition, control }: Props) {
  const text = useText()
  const { isDeleted, refreshFailure, refresh } = control
  const viewer = useViewer()
  useMatchingTeamEvents(
    competition.team,
    (event) => changesOwnWork(event, competition.id, viewer.id),
    refresh,
    control.hasSeen
  )

  const { name, flag_format, description } = competition
  const facts = hasFacts(competition)
  const links = hasLinks(competition)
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
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <PageHeading>{text.competitionInformation}</PageHeading>
          <p className="wrap-anywhere text-muted-foreground">
            <UntrustedText>{name}</UntrustedText>
          </p>
        </div>
        <fieldset disabled={isDeleted}>
          <EditCompetition competition={competition} onSave={control.edit} />
        </fieldset>
      </header>
      <div
        className={isSplit ? "page-split xl:grid-rows-[auto_1fr]" : "page-main"}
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
    </PageContent>
  )
}
