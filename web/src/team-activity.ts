import {
  getCompetitions,
  getTeam,
  getTeamEvents,
  type Team,
  type TeamEvent,
  teamEventsPerPage,
} from "@/api"
import type { LoadedEvents } from "@/loaded-events"

/** Names by ID, the current ones where they are known. */
export type TeamNames = {
  users: Map<string, string>
  competitions: Map<string, string>
  /** As last loaded, for the member cards. */
  team?: Team
}

export type LoadedTeamActivity = {
  names: TeamNames
  newest: LoadedEvents<TeamEvent>
  /** The last event of the team when `newest` was loaded. */
  cursor: number
}

const minEventsPerLoad = 20

/** Loads the newest events. Each load of other events adds the names in them to `names`. */
export async function loadTeamActivity(
  teamId: string
): Promise<LoadedTeamActivity> {
  const names: TeamNames = { users: new Map(), competitions: new Map() }
  const [{ cursor }] = await Promise.all([
    // After the last possible event, the answer has only the cursor.
    getTeamEvents(teamId, Number.MAX_SAFE_INTEGER),
    updateNames(teamId, names),
  ])
  const newest = await loadEventsUpTo(teamId, cursor, names)
  return { names, newest, cursor }
}

/** Loads all events after the cursor, newest first. */
export async function loadEventsAfter(
  teamId: string,
  cursor: number,
  names: TeamNames
) {
  await updateNames(teamId, names)
  const found: TeamEvent[] = []
  let page = await getTeamEvents(teamId, cursor)
  found.push(...page.events)
  while (page.more) {
    page = await getTeamEvents(teamId, page.cursor)
    found.push(...page.events)
  }
  const newestFirst = found.reverse()
  addNames(names, newestFirst)
  return {
    events: newestFirst.filter(isListed),
    cursor: page.cursor,
  }
}

async function updateNames(teamId: string, names: TeamNames) {
  const [team, currentCompetitions] = await Promise.all([
    getTeam(teamId),
    getCompetitions(teamId),
  ])
  names.team = team
  const { users, competitions } = names
  for (const { id, name, invited_by } of team.members) {
    users.set(id, name)
    if (invited_by) users.set(invited_by.id, invited_by.name)
  }
  for (const { id, name } of currentCompetitions) competitions.set(id, name)
}

/** The team sees these of the challenge activity, because they lead to its permanent deletion. */
const fileDeletionEvents = new Set<TeamEvent["type"]>([
  "attachment_deleted",
  "attachment_restored",
  "attachment_purged",
])

/** Some events are about many challenges and name none of them. */
const isChallengeEvent = ({ type, challenge }: TeamEvent) =>
  !fileDeletionEvents.has(type) &&
  (challenge !== null ||
    type === "points_changed" ||
    type === "solvers_changed" ||
    type === "challenges_imported")

/** An `announcements_imported` event of the sync counts them in one row. */
const isSyncedAnnouncement = ({ type, actor }: TeamEvent) =>
  type === "announcement_added" && actor.system === "sync"

const isListed = (event: TeamEvent) =>
  !isChallengeEvent(event) &&
  !isSyncedAnnouncement(event) &&
  // The system log has it. It is not activity of the team.
  event.type !== "member_profile_changed"

/** Leaves out what happened to challenges, which can be hundreds of events in a row. */
async function loadEventsUpTo(
  teamId: string,
  last: number,
  names: TeamNames
): Promise<LoadedEvents<TeamEvent>> {
  const found: TeamEvent[] = []
  let end = last
  while (end > 0 && found.length < minEventsPerLoad) {
    const since = Math.max(0, end - teamEventsPerPage)
    const { events } = await getTeamEvents(teamId, since)
    const newestFirst = events.filter(({ seq }) => seq <= end).reverse()
    addNames(names, newestFirst)
    found.push(...newestFirst.filter(isListed))
    end = since
  }
  return {
    events: found,
    loadOlder: end > 0 ? () => loadEventsUpTo(teamId, end, names) : undefined,
  }
}

function addNames({ users, competitions }: TeamNames, events: TeamEvent[]) {
  for (const { type, actor, competition, data } of events) {
    if (actor.user) users.set(actor.user.id, actor.user.name)
    if (type === "member_changed" && data.user && data.name) {
      addMissing(users, data.user, data.name)
    }
    if (type === "competition_changed" && competition && data.name) {
      addMissing(competitions, competition, data.name)
    }
  }
}

function addMissing(names: Map<string, string>, id: string, name: string) {
  if (!names.has(id)) names.set(id, name)
}
