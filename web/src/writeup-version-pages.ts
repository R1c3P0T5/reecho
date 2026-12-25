import type { WriteupVersionPage } from "@/api"

/** Adds the newest page to the loaded versions. Loaded versions that it does not reach are dropped. */
export function withNewestVersions(
  loaded: WriteupVersionPage,
  newest: WriteupVersionPage
): WriteupVersionPage {
  const reached = newest.versions.at(-1)?.version ?? 0
  const highest = loaded.versions[0]?.version ?? 0
  // An older answer can arrive after a newer one.
  if ((newest.versions[0]?.version ?? 0) < highest) return loaded
  const older = loaded.versions.filter(({ version }) => version < reached)
  if (highest < reached - 1 || older.length === 0) return newest
  return { versions: [...newest.versions, ...older], more: loaded.more }
}
