import { useEffect, useMemo, useRef, useState } from "react"
import { useLocation, useNavigate, useSearchParams } from "react-router"

import { type FullChallenge, isGone, isOutdated } from "@/api"
import { changesChallenge } from "@/board-events"
import { BackLink } from "@/components/back-link"
import { ChallengeDeleted } from "@/components/challenge-deleted"
import { ChallengeLink } from "@/components/challenge-link"
import { EarlierWriteup } from "@/components/earlier-writeup"
import { PageContent } from "@/components/page-content"
import { PageHeading } from "@/components/page-heading"
import { RefreshFailure } from "@/components/refresh-failure"
import { UntrustedText } from "@/components/untrusted-text"
import { WhenLoaded } from "@/components/when-loaded"
import { WriteupEditor } from "@/components/writeup-editor"
import { WriteupReading } from "@/components/writeup-reading"
import { WriteupReference } from "@/components/writeup-reference"
import { WriteupVersions } from "@/components/writeup-versions"
import { WriteupsBackLink } from "@/components/writeups-back-link"
import type { ChallengeControl } from "@/hooks/use-challenge"
import { ChallengeInView } from "@/hooks/use-challenge-in-view"
import { useCompetition } from "@/hooks/use-competition"
import { useDraft } from "@/hooks/use-draft"
import { type ApplyEdit, EditTarget } from "@/hooks/use-edit-target"
import { FindingNumbers, FindingsPath } from "@/hooks/use-finding-numbers"
import { useIsWide } from "@/hooks/use-is-wide"
import { useMatchingTeamEvents } from "@/hooks/use-team-events"
import { TeamFiles } from "@/hooks/use-team-files"
import { useUploadLeaveCheck } from "@/hooks/use-upload-leave-check"
import { useWriteup } from "@/hooks/use-writeup"
import { useText } from "@/i18n/language"
import { liveTeamFiles } from "@/team-file-names"
import { writeupDraft } from "@/writeup-draft"
import { historyIndex, type ListOrigin } from "@/writeup-list-origin"

const focus = (button: HTMLButtonElement | null) => button?.focus()

type Props = {
  challenge: FullChallenge
  control: ChallengeControl
}

export function WriteupContent({ challenge, control }: Props) {
  const text = useText().writeup
  const { team } = useCompetition().competition
  useMatchingTeamEvents(
    team,
    (event) => changesChallenge(event, challenge),
    control.refresh,
    control.hasSeen
  )
  const writeup = useWriteup(challenge.id, team)
  const latest =
    writeup.loaded.state === "loaded" ? writeup.loaded.value.version : 0
  useUploadLeaveCheck(challenge.id)
  const { pathname, state } = useLocation()
  const navigate = useNavigate()
  const draft = useDraft<{ entered: unknown }>(writeupDraft(challenge.id))
  const [isEditing, setIsEditing] = useState(
    () => state?.isWriting === true || draft.initial.entered !== undefined
  )
  const [hasLeftReading, setHasLeftReading] = useState(false)
  const [search, setSearch] = useSearchParams()
  const version = search.get("version") ?? ""
  // Number() would also take " 2", "2e1" and "0x2".
  const asked = /^[1-9]\d*$/.test(version) ? Number(version) : 0
  /** Whether the URL names a version that a later one replaced. */
  const isEarlier = (latest: number) => asked > 0 && asked < latest
  const isAway = isEditing || isEarlier(latest)
  if (isAway && !hasLeftReading) setHasLeftReading(true)

  // Also from a link on this page.
  if (state?.isWriting && !isEditing) setIsEditing(true)

  const list: ListOrigin | undefined = state?.list
  // Else a reload would open the editor again. A list that led here is one entry back.
  useEffect(() => {
    const hasArrived = list !== undefined && list.index === undefined
    if (!state?.isWriting && !hasArrived) return
    navigate(pathname, {
      replace: true,
      state: list && {
        list: { ...list, index: list.index ?? historyIndex() - 1 },
      },
    })
  }, [state, list, pathname, navigate])
  const editor = useRef<ApplyEdit>(null)
  const showsReference = useIsWide() && isEditing
  const challengePath = `/challenges/${challenge.id}`
  const teamFiles = useMemo(() => liveTeamFiles(challenge), [challenge])
  const listed = challenge.findings.map(({ number }) => number).join()
  // Every text with a link renders again when the set changes.
  const numbers = useMemo(
    () => new Set(listed.split(",").map(Number)),
    [listed]
  )
  /** A refusal can be the first sign that the page is out of date. */
  async function followingRefusal(change: Promise<void>) {
    try {
      await change
    } catch (error) {
      if (isGone(error)) control.refresh()
      else if (isOutdated(error)) writeup.refresh()
      throw error
    }
  }
  const save = (version: number, text: string) =>
    followingRefusal(writeup.save(version, text))
  // The notice of a challenge that is gone says enough.
  const refreshFailure = control.isDeleted
    ? undefined
    : (control.refreshFailure ?? writeup.refreshFailure)
  return (
    <ChallengeInView value={challenge}>
      <FindingNumbers value={numbers}>
        <FindingsPath value={showsReference ? undefined : challengePath}>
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
            <TeamFiles value={teamFiles}>
              <EditTarget value={editor}>
                <div className="page-split pb-16">
                  <div className="flex min-w-0 flex-col gap-8">
                    <header className="flex min-w-0 flex-col gap-2">
                      {list ? (
                        <div className="flex flex-wrap items-center gap-x-4">
                          <WriteupsBackLink list={list} />
                          <ChallengeLink challenge={challenge} />
                        </div>
                      ) : (
                        <BackLink to={challengePath}>
                          <span className="wrap-anywhere min-w-0">
                            <UntrustedText>{challenge.name}</UntrustedText>
                          </span>
                        </BackLink>
                      )}
                      <PageHeading>{text.heading(challenge.name)}</PageHeading>
                    </header>
                    <WhenLoaded loaded={writeup.loaded} onRetry={writeup.retry}>
                      {(current) =>
                        isEditing ? (
                          <WriteupEditor
                            challenge={challenge}
                            writeup={current}
                            onSave={save}
                            onClose={() => setIsEditing(false)}
                          />
                        ) : isEarlier(current.version) ? (
                          <EarlierWriteup
                            challenge={challenge}
                            version={asked}
                            latest={current.version}
                            onRestore={(text) => save(current.version, text)}
                            onRestored={() => setSearch({}, { state })}
                            onStale={writeup.refresh}
                          />
                        ) : (
                          <WriteupReading
                            challenge={challenge}
                            writeup={current}
                            onMarkComplete={() =>
                              followingRefusal(
                                writeup.complete(current.version)
                              )
                            }
                            onReopen={() => followingRefusal(writeup.reopen())}
                            onEdit={() => setIsEditing(true)}
                            editButton={hasLeftReading ? focus : undefined}
                          />
                        )
                      }
                    </WhenLoaded>
                  </div>
                  {!isEditing && latest > 1 && (
                    <aside className="min-w-0">
                      <WriteupVersions
                        challengeId={challenge.id}
                        latest={latest}
                        shownVersion={isEarlier(latest) ? asked : latest}
                      />
                    </aside>
                  )}
                  {showsReference && (
                    <aside className="sticky top-4 max-h-[calc(100dvh-2rem)] min-w-0 overflow-y-auto">
                      <WriteupReference challenge={challenge} />
                    </aside>
                  )}
                </div>
              </EditTarget>
            </TeamFiles>
          </PageContent>
        </FindingsPath>
      </FindingNumbers>
    </ChallengeInView>
  )
}
