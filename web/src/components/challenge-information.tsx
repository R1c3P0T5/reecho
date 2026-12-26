import { PencilIcon, UploadIcon } from "lucide-react"
import { useId, useState } from "react"
import { useLocation } from "react-router"

import type { FullChallenge } from "@/api"
import { boardAddress } from "@/board-address"
import { categoriesOf } from "@/categories"
import { AddOrganizerFiles } from "@/components/add-organizer-files"
import { BackLink } from "@/components/back-link"
import { ChallengeActions } from "@/components/challenge-actions"
import { ChallengeAnnouncements } from "@/components/challenge-announcements"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { ChallengeHeader } from "@/components/challenge-header"
import { ChallengeHints } from "@/components/challenge-hints"
import { ChallengeText } from "@/components/challenge-text"
import { ChallengeVersions } from "@/components/challenge-versions"
import { Connection } from "@/components/connection"
import { EditChallenge } from "@/components/edit-challenge"
import { InPlaceForm } from "@/components/in-place-form"
import { OrganizerFiles } from "@/components/organizer-files"
import { Button } from "@/components/ui/button"
import { UnseenUpdate } from "@/components/unseen-update"
import type { ChallengeControl } from "@/hooks/use-challenge"
import { useCompetition } from "@/hooks/use-competition"
import { useText } from "@/i18n/language"

type Props = { challenge: FullChallenge; control: ChallengeControl }

/** What the organizers say about a challenge, and the forms that change it in place. */
export function ChallengeInformation({ challenge, control }: Props) {
  const text = useText()
  const location = useLocation()
  const { competition } = useCompetition()
  const descriptionId = useId()
  const editId = useId()
  /** What the open form changes. It stays when a link to CTFd happens meanwhile, so that the input is not lost. */
  const [form, setForm] = useState<"details" | "files">()
  const close = () => setForm(undefined)
  const isFromCTFd = challenge.managed_by === "platform"
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <BackLink to={boardAddress(competition, location)}>{text.board}</BackLink>
      {form === "details" ? (
        <InPlaceForm
          label={text.editChallenge}
          onClose={close}
          elementToFocus={() => document.getElementById(editId)}
        >
          <EditChallenge
            challenge={challenge}
            categories={categoriesOf(control.otherChallenges)}
            onSave={control.edit}
            onDone={close}
          />
        </InPlaceForm>
      ) : (
        <ChallengeFieldset>
          <ChallengeHeader
            challenge={challenge}
            actions={<ChallengeActions challenge={challenge} />}
            editButton={
              // The open form takes its place.
              form !== "files" && (
                <Button
                  id={editId}
                  variant="ghost"
                  className="-mx-2.5"
                  onClick={() => setForm(isFromCTFd ? "files" : "details")}
                >
                  {isFromCTFd ? (
                    <UploadIcon data-icon="inline-start" />
                  ) : (
                    <PencilIcon data-icon="inline-start" />
                  )}
                  {isFromCTFd ? text.attachments.addFiles : text.edit}
                </Button>
              )
            }
            versionsButton={<ChallengeVersions challenge={challenge} />}
          />
        </ChallengeFieldset>
      )}
      {challenge.announcements.length > 0 && (
        <ChallengeAnnouncements announcements={challenge.announcements} />
      )}
      <UnseenUpdate challenge={challenge} />
      {form !== "details" && challenge.description && (
        <section aria-labelledby={descriptionId}>
          <h2 id={descriptionId} className="sr-only">
            {text.description}
          </h2>
          <ChallengeText
            challenge={challenge}
            name={text.description}
            headingsBelow={2}
          >
            {challenge.description}
          </ChallengeText>
        </section>
      )}
      {form !== "details" && challenge.connection && (
        <Connection connection={challenge.connection} />
      )}
      {form === "files" && (
        <InPlaceForm
          label={text.attachments.addFiles}
          onClose={close}
          elementToFocus={() => document.getElementById(editId)}
        >
          <AddOrganizerFiles challenge={challenge} onDone={close} />
        </InPlaceForm>
      )}
      <OrganizerFiles
        challenge={challenge}
        onUploaded={control.refresh}
        // An open form lists them itself.
        hidesFiles={form !== undefined}
      />
      {challenge.hints.length > 0 && <ChallengeHints challenge={challenge} />}
    </div>
  )
}
