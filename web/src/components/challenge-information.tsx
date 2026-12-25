import { PencilIcon } from "lucide-react"
import { useId, useState } from "react"
import { useLocation } from "react-router"

import type { FullChallenge } from "@/api"
import { boardAddress } from "@/board-address"
import { categoriesOf } from "@/categories"
import { AddOrganizerFiles } from "@/components/add-organizer-files"
import { BackLink } from "@/components/back-link"
import { ChallengeActions } from "@/components/challenge-actions"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { ChallengeHeader } from "@/components/challenge-header"
import { ChallengeHints } from "@/components/challenge-hints"
import { ChallengeVersions } from "@/components/challenge-versions"
import { EditChallenge } from "@/components/edit-challenge"
import { InPlaceForm } from "@/components/in-place-form"
import { OrganizerText } from "@/components/organizer-text"
import { Button } from "@/components/ui/button"
import { UnseenUpdate } from "@/components/unseen-update"
import type { ChallengeControl } from "@/hooks/use-challenge"
import { useCompetition } from "@/hooks/use-competition"
import { useText } from "@/i18n/language"

type Props = { challenge: FullChallenge; control: ChallengeControl }

/** What the organizers say about a challenge, and the form that changes it in its place. */
export function ChallengeInformation({ challenge, control }: Props) {
  const text = useText()
  const location = useLocation()
  const { competition } = useCompetition()
  const descriptionId = useId()
  const editId = useId()
  /** What the open form changes. It stays when a link to CTFd happens meanwhile, so that the input is not lost. */
  const [form, setForm] = useState<"details" | "files">()
  const close = () => setForm(undefined)
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <BackLink to={boardAddress(competition, location)}>{text.board}</BackLink>
      {form ? (
        <InPlaceForm
          label={text.editChallenge}
          onClose={close}
          elementToFocus={() => document.getElementById(editId)}
        >
          {form === "files" ? (
            <AddOrganizerFiles challenge={challenge} onDone={close} />
          ) : (
            <EditChallenge
              challenge={challenge}
              categories={categoriesOf(control.otherChallenges)}
              onSave={control.edit}
              onDone={close}
            />
          )}
        </InPlaceForm>
      ) : (
        <ChallengeFieldset>
          <ChallengeHeader
            challenge={challenge}
            actions={<ChallengeActions challenge={challenge} />}
            editButton={
              <Button
                id={editId}
                variant="ghost"
                className="-mx-2.5"
                onClick={() =>
                  setForm(challenge.managed_by === "ctfd" ? "files" : "details")
                }
              >
                <PencilIcon data-icon="inline-start" />
                {text.edit}
              </Button>
            }
            versionsButton={<ChallengeVersions challenge={challenge} />}
          />
        </ChallengeFieldset>
      )}
      <UnseenUpdate challenge={challenge} />
      {!form && (
        <section aria-labelledby={descriptionId}>
          <h2 id={descriptionId} className="sr-only">
            {text.description}
          </h2>
          {challenge.description ? (
            <OrganizerText
              challenge={challenge}
              name={text.description}
              headingsBelow={2}
            >
              {challenge.description}
            </OrganizerText>
          ) : (
            <p className="text-muted-foreground">{text.noDescription}</p>
          )}
        </section>
      )}
      {challenge.hints.length > 0 && <ChallengeHints challenge={challenge} />}
    </div>
  )
}
