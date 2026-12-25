import { useEffect, useMemo, useState } from "react"
import { useLocation, useNavigate } from "react-router"

import { type BoardCompetition, type FullChallenge, isGone } from "@/api"
import { changesChallenge } from "@/board-events"
import { BackLink } from "@/components/back-link"
import { ChallengeDeleted } from "@/components/challenge-deleted"
import { PageContent } from "@/components/page-content"
import { PageHeading } from "@/components/page-heading"
import { RefreshFailure } from "@/components/refresh-failure"
import { UntrustedText } from "@/components/untrusted-text"
import { WhenLoaded } from "@/components/when-loaded"
import { WriteupEditor } from "@/components/writeup-editor"
import { WriteupReading } from "@/components/writeup-reading"
import type { ChallengeControl } from "@/hooks/use-challenge"
import { useDraft } from "@/hooks/use-draft"
import { FindingNumbers, FindingsPath } from "@/hooks/use-finding-numbers"
import { useMatchingTeamEvents } from "@/hooks/use-team-events"
import { useWriteup } from "@/hooks/use-writeup"
import { useText } from "@/i18n/language"
import { writeupDraft } from "@/writeup-draft"

const focus = (button: HTMLButtonElement | null) => button?.focus()

type Props = {
  competition: BoardCompetition
  challenge: FullChallenge
  control: ChallengeControl
}

export function WriteupContent({ competition, challenge, control }: Props) {
  const text = useText().writeup
  const { team } = competition
  useMatchingTeamEvents(
    team,
    (event) => changesChallenge(event, challenge),
    control.refresh,
    control.hasSeen
  )
  const writeup = useWriteup(challenge.id, team)
  const { pathname, state } = useLocation()
  const navigate = useNavigate()
  const draft = useDraft<{ entered: unknown }>(writeupDraft(challenge.id))
  const [isEditing, setIsEditing] = useState(
    () => state?.isWriting === true || draft.initial.entered !== undefined
  )
  const [hasEdited, setHasEdited] = useState(false)

  // Also from a link on this page.
  if (state?.isWriting && !isEditing) setIsEditing(true)

  // Else a reload would open the editor again.
  useEffect(() => {
    if (state?.isWriting) navigate(pathname, { replace: true })
  }, [state, pathname, navigate])
  const challengePath = `/challenges/${challenge.id}`
  const listed = challenge.findings.map(({ number }) => number).join()
  // Every text with a link renders again when the set changes.
  const numbers = useMemo(
    () => new Set(listed.split(",").map(Number)),
    [listed]
  )
  /** A refusal can be the first sign that the challenge is out of reach. */
  async function save(version: number, text: string) {
    try {
      await writeup.save(version, text)
    } catch (error) {
      if (isGone(error)) control.refresh()
      throw error
    }
  }
  // The notice of a challenge that is gone says enough.
  const refreshFailure = control.isDeleted
    ? undefined
    : (control.refreshFailure ?? writeup.refreshFailure)
  return (
    <FindingNumbers value={numbers}>
      <FindingsPath value={challengePath}>
        <PageContent>
          {control.isDeleted && <ChallengeDeleted />}
          {refreshFailure && (
            <RefreshFailure
              failure={refreshFailure}
              onRetry={() => {
                control.refreshAll()
                writeup.refresh()
              }}
            />
          )}
          {/* The space lets the end of the page scroll above a notice. */}
          <div className="page-main pb-16">
            <header className="flex min-w-0 flex-col gap-2">
              <BackLink to={challengePath}>
                <span className="wrap-anywhere min-w-0">
                  <UntrustedText>{challenge.name}</UntrustedText>
                </span>
              </BackLink>
              <PageHeading>{text.heading(challenge.name)}</PageHeading>
            </header>
            <WhenLoaded loaded={writeup.loaded} onRetry={writeup.retry}>
              {(current) =>
                isEditing ? (
                  <WriteupEditor
                    challenge={challenge}
                    writeup={current}
                    onSave={save}
                    onClose={() => {
                      setIsEditing(false)
                      setHasEdited(true)
                    }}
                  />
                ) : (
                  <WriteupReading
                    writeup={current}
                    onEdit={() => setIsEditing(true)}
                    editButton={hasEdited ? focus : undefined}
                  />
                )
              }
            </WhenLoaded>
          </div>
        </PageContent>
      </FindingsPath>
    </FindingNumbers>
  )
}
