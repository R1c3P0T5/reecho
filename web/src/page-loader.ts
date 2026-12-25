import {
  type LoaderFunctionArgs,
  matchPath,
  type ShouldRevalidateFunctionArgs,
} from "react-router"

import {
  type BoardCompetition,
  getBoard,
  getCompetitions,
  getCTFdOverview,
  getInvites,
  getTeam,
  type User,
} from "@/api"
import { hoursShownAtFirst, loadClaimHistory } from "@/claim-history"
import { loadBoard, loadChallenge } from "@/hooks/use-challenge"
import { loadNewestEvents } from "@/hooks/use-challenge-events"
import { loadCompetitionInformation } from "@/hooks/use-competition-information"
import { loadFlagTexts } from "@/hooks/use-flag-texts"
import { loadCurrentWriteup } from "@/hooks/use-writeup"
import { loadNewestVersions } from "@/hooks/use-writeup-versions"
import { lastEventBefore, loadChangesSince } from "@/last-visit"
import { PageAnswers } from "@/page-answers"
import { endPageReload, isPageReloadRequested } from "@/page-reload"
import { sessionUser } from "@/session-user"
import { loadSystemEvents } from "@/system-events"
import { loadTeamActivity } from "@/team-activity"
import { getAgentsOfTeams, getTeamAgents } from "@/team-agents"
import { isSameHandle } from "@/team-handle"

type PageRequests = (
  page: PageAnswers,
  /** What stands for the parameter in the path. */
  name: string,
  user: User
) => Promise<unknown>

/** Requests what a page shows as it opens. Its components request whatever is missing here. */
const requestsByPath: Record<string, PageRequests> = {
  "/": (page, _, { teams }) =>
    Promise.all(teams.map(({ id }) => page.request(getCompetitions, id))),
  "/settings": async (page, _, { teams }) => {
    if (teams.length === 0) return
    await page.request(getAgentsOfTeams, teams.map(({ id }) => id).join(" "))
  },
  "/system/log": async (page, _, { is_admin }) => {
    if (is_admin) await page.request(loadSystemEvents, undefined)
  },
  "/teams/:handle/settings": async (page, handle, { teams }) => {
    const team = teams.find((team) => isSameHandle(team.handle, handle))
    if (!team) return
    const requests: Promise<unknown>[] = [page.request(getTeam, team.id)]
    if (team.role === "captain") {
      requests.push(page.request(getInvites, team.id))
      requests.push(page.request(getTeamAgents, team.id))
    }
    await Promise.all(requests)
  },
  "/teams/:handle/activity": async (page, handle, { teams }) => {
    const team = teams.find((team) => isSameHandle(team.handle, handle))
    if (team) await page.request(loadTeamActivity, team.id)
  },
  "/competitions/:competition": requestCompetition,
  "/competitions/:competition/dashboard": async (page, id, user) => {
    const competition = await requestCompetition(page, id)
    if (competition) await requestDashboard(page, competition, user)
  },
  "/competitions/:competition/information": async (page, id) => {
    const loaded = await page.request(loadCompetitionInformation, id)
    if (loaded.state !== "loaded") return
    await page.request(getTeam, loaded.value.competition.team)
  },
  "/competitions/:competition/ctfd": requestCTFd,
  "/competitions/:competition/ctfd/edit": requestCTFd,
  "/challenges/:challenge": (page, id) =>
    Promise.all([
      requestChallengeWithFlags(page, id),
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
  const board = await page.request(getBoard, id)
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
  if (loaded.state !== "loaded") return
  const { challenge } = loaded.value
  const board = await page.request(loadBoard, challenge.competition)
  if (board.state === "loaded") {
    await page.request(getTeam, board.value.competition.team)
  }
  return challenge
}

async function requestChallengeWithFlags(page: PageAnswers, id: string) {
  const challenge = await requestChallenge(page, id)
  if (challenge?.flags.length) await page.requestBriefly(loadFlagTexts, id)
}

/** Answers before the router opens the page, so that the last one stays until then. */
export async function loadPage({
  params,
  request: { signal },
}: LoaderFunctionArgs) {
  const user = sessionUser()
  const page = new PageAnswers(user?.id)
  if (!user) return page
  for (const [path, request] of Object.entries(requestsByPath)) {
    const match = matchPath(path, `/${params["*"]}`)
    if (!match) continue
    await request(page, Object.values(match.params)[0] ?? "", user)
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
