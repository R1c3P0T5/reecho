import {
  type LoaderFunctionArgs,
  matchPath,
  type ShouldRevalidateFunctionArgs,
} from "react-router"

import {
  type BoardCompetition,
  type FullChallenge,
  getAnnouncements,
  getCompetition,
  getCompetitions,
  getCTFdOverview,
  getInvites,
  getMemberHistory,
  getTeam,
  getTeamClaims,
  getWriteupsDue,
  RequestError,
  type User,
} from "@/api"
import { unseenRange } from "@/challenge-versions"
import { hoursShownAtFirst, loadClaimHistory } from "@/claim-history"
import { heldCompetition } from "@/held-competition"
import { loadBoard } from "@/hooks/use-board"
import { loadChallenge } from "@/hooks/use-challenge"
import { loadNewestEvents } from "@/hooks/use-challenge-events"
import { loadNewestChallengeVersions } from "@/hooks/use-challenge-versions"
import { loadFlagTexts } from "@/hooks/use-flag-texts"
import { loadRevisions, revisionRange } from "@/hooks/use-revisions"
import { loadCurrentWriteup } from "@/hooks/use-writeup"
import { loadNewestVersions } from "@/hooks/use-writeup-versions"
import { knownCompetition, visitedCompetition } from "@/known-competitions"
import { lastEventBefore, loadChangesSince } from "@/last-visit"
import { PageAnswers } from "@/page-answers"
import { endPageReload, isPageReloadRequested } from "@/page-reload"
import { seenVersion, seenVersionKey } from "@/seen-version"
import { sessionUser } from "@/session-user"
import { loadSystemEvents } from "@/system-events"
import { loadSystemStatus } from "@/system-status"
import { loadTeamActivity } from "@/team-activity"
import { getApiTokensOfTeams, getTeamApiTokens } from "@/team-api-tokens"
import { isSameHandle, isSameName } from "@/team-handle"

type PageRequests = (
  page: PageAnswers,
  /** What stands for the parameter in the path. */
  name: string,
  user: User,
  /** What stands for the second parameter. */
  second: string
) => Promise<unknown>

/** Requests what a page shows as it opens. Its components request whatever is missing here. */
const requestsByPath: Record<string, PageRequests> = {
  "/": (page, _, { teams }) =>
    Promise.all([
      teams.length > 0 && page.request(getWriteupsDue, undefined),
      ...teams.flatMap(({ id }) => [
        page.request(getCompetitions, id),
        page.request(getTeamClaims, id),
      ]),
    ]),
  "/settings/tokens": async (page, _, { teams }) => {
    if (teams.length === 0) return
    await page.request(getApiTokensOfTeams, teams.map(({ id }) => id).join(" "))
  },
  "/settings/system/status": async (page, _, { is_admin }) => {
    if (is_admin) await page.request(loadSystemStatus, undefined)
  },
  "/settings/system/log": async (page, _, { is_admin }) => {
    if (is_admin) await page.request(loadSystemEvents, "all")
  },
  "/teams/:handle": async (page, handle, { teams }) => {
    const team = teams.find((team) => isSameHandle(team.handle, handle))
    if (!team) return
    await Promise.all([
      page.request(getCompetitions, team.id),
      page.request(getTeamClaims, team.id),
      page.request(getTeam, team.id),
      // After many changes to challenges it takes several requests.
      page.requestBriefly(loadTeamActivity, team.id),
    ])
  },
  "/teams/:handle/members": async (page, handle, { teams }) => {
    const team = teams.find((team) => isSameHandle(team.handle, handle))
    if (!team) return
    await Promise.all([
      page.request(getTeam, team.id),
      team.role === "captain" && page.request(getInvites, team.id),
    ])
  },
  "/teams/:handle/members/:name": async (page, handle, { teams }, name) => {
    const team = teams.find((team) => isSameHandle(team.handle, handle))
    if (!team) return
    const [loaded] = await Promise.all([
      page.request(getTeam, team.id),
      page.request(getTeamClaims, team.id),
    ])
    if (loaded.state !== "loaded") return
    const member = loaded.value.members.find((each) =>
      isSameName(each.name, name)
    )
    if (member) {
      await page.request(getMemberHistory, `${team.id}/members/${member.id}`)
    }
  },
  "/teams/:handle/tokens": async (page, handle, { teams }) => {
    const team = teams.find((team) => isSameHandle(team.handle, handle))
    if (team?.role === "captain") {
      await page.request(getTeamApiTokens, team.id)
    }
  },
  "/teams/:handle/settings": async (page, handle, { teams }) => {
    const team = teams.find((team) => isSameHandle(team.handle, handle))
    if (team?.role === "captain") await page.request(getTeam, team.id)
  },
  "/teams/:handle/activity": async (page, handle, { teams }) => {
    const team = teams.find((team) => isSameHandle(team.handle, handle))
    if (team) await page.request(loadTeamActivity, team.id)
  },
  "/competitions/:competition": requestCompetition,
  "/competitions/:competition/writeups": requestCompetition,
  "/competitions/:competition/announcements": (page, id) =>
    Promise.all([
      requestCompetition(page, id),
      page.request(getAnnouncements, id),
    ]),
  "/competitions/:competition/dashboard": async (page, id, user) => {
    const competition = await requestCompetition(page, id)
    if (competition) await requestDashboard(page, competition, user)
  },
  "/competitions/:competition/information": (page, id) =>
    Promise.all([
      requestCompetition(page, id),
      page.request(getCompetition, id),
    ]),
  "/competitions/:competition/connection": requestCTFd,
  "/competitions/:competition/connection/edit": requestCTFd,
  "/challenges/:challenge": (page, id, user) =>
    Promise.all([
      requestChallengePage(page, id, user),
      page.requestBriefly(loadNewestEvents, id),
    ]),
  "/challenges/:challenge/writeup": (page, id) =>
    Promise.all([
      requestChallenge(page, id),
      page.request(loadCurrentWriteup, id),
      page.requestBriefly(loadNewestVersions, id),
    ]),
}

/** Requests what every page of the competition needs. */
async function requestCompetition(page: PageAnswers, id: string) {
  page.competitionId = id
  const held = heldCompetition()
  if (held?.id === id) return held
  const board = await page.request(loadBoard, id)
  if (board.state !== "loaded") return
  const { competition } = board.value
  await page.request(getTeam, competition.team)
  return competition
}

async function requestDashboard(
  page: PageAnswers,
  competition: BoardCompetition,
  user: User
) {
  const { id, ends_at } = competition
  const since = lastEventBefore(user.id, id, Date.now())
  const hours = hoursShownAtFirst(competition)
  await Promise.all([
    page.requestBriefly(loadClaimHistory, {
      competitionId: id,
      ends_at,
      hours,
    }),
    since !== null &&
      page.requestBriefly(loadChangesSince, { competitionId: id, since }),
  ])
}

async function requestCTFd(page: PageAnswers, id: string) {
  await Promise.all([
    requestCompetition(page, id),
    page.request(getCTFdOverview, id),
  ])
}

async function requestChallenge(page: PageAnswers, id: string) {
  const loaded = await page.request(loadChallenge, id)
  if (loaded.state === "failed") page.failure = loaded.failure
  if (loaded.state !== "loaded") return
  const { challenge } = loaded.value
  await requestCompetition(page, challenge.competition)
  return challenge
}

async function requestChallengePage(page: PageAnswers, id: string, user: User) {
  const challenge = await requestChallenge(page, id)
  if (!challenge) return
  await Promise.all([
    challenge.flags.length > 0 && page.requestBriefly(loadFlagTexts, id),
    challenge.version > 1 && page.briefly(requestUpdate(page, challenge, user)),
  ])
}

/** Requests the versions, and the content of those that the user has not seen. */
async function requestUpdate(
  page: PageAnswers,
  { id, version }: FullChallenge,
  user: User
) {
  const list = await page.request(loadNewestChallengeVersions, id)
  if (list.state !== "loaded") return
  const seen = seenVersion(seenVersionKey(user.id, id), version)
  const range = unseenRange(list.value.versions, seen, user.id, version)
  if (range) {
    await page.request(loadRevisions, revisionRange(id, range.from, range.to))
  }
}

/**
 * Gives the path by ID for a path that names a competition by handles, because the requests go by ID.
 * Unset when the page has failed to find the competition.
 */
async function pathById(page: PageAnswers, path: string, { teams }: User) {
  const match = matchPath("/teams/:handle/competitions/:competition/*", path)
  if (!match) return path
  const { handle = "", competition = "", "*": rest = "" } = match.params
  const team = teams.find((team) => isSameHandle(team.handle, handle))
  if (team && !knownCompetition(team.id, competition)) {
    const listed = await page.request(getCompetitions, team.id)
    if (listed.state === "failed") {
      page.failure = listed.failure
      return
    }
  }
  const id =
    (team && knownCompetition(team.id, competition)?.id) ??
    // Back and Forward lead to former handles too.
    visitedCompetition(handle, competition)
  if (!id) {
    page.failure = new RequestError(404, "not_found")
    return
  }
  return `/competitions/${id}/${rest}`
}

/** Answers before the router opens the page, so that the last one stays until then. */
export async function loadPage({
  params,
  request: { signal },
}: LoaderFunctionArgs) {
  const user = sessionUser()
  const page = new PageAnswers(user?.id)
  if (!user) return page
  const opened = await pathById(page, `/${params["*"]}`, user)
  if (opened === undefined) return page
  for (const [path, request] of Object.entries(requestsByPath)) {
    const match = matchPath(path, opened)
    if (!match) continue
    const [first = "", second = ""] = Object.values(match.params)
    await request(page, first, user, second)
  }
  // What has interrupted a reload must load the page too.
  if (!signal.aborted) endPageReload()
  return page
}

/** A page keeps its answers when only its filter or its hash changes. */
export const opensPage = ({
  currentUrl,
  nextUrl,
}: ShouldRevalidateFunctionArgs) =>
  isPageReloadRequested() || currentUrl.pathname !== nextUrl.pathname
