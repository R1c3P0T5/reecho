import type { Attachment, Finding, Flag, FlagStatus } from "@/api"
import { effectiveVerdict } from "@/findings"

export const challengeNodeId = "challenge"

/** What can lead to a finding or a flag, and what it leads to. */
export type MapNode = { id: string; premises: string[] } & (
  | { kind: "challenge"; connection: string; files: string[] }
  | { kind: "finding"; finding: Finding; isPremiseOverturned: boolean }
  /** The flags that have the same status and the same premises. */
  | { kind: "flags"; status: FlagStatus; flags: Flag[] }
)

type Source = {
  connection: string
  attachments: Attachment[]
  findings: Finding[]
  flags: Flag[]
}

/**
 * The challenge, its findings and flags, with what led to each.
 * The premises never form a cycle, whatever the server sends.
 */
export function findingGraph(source: Source, showsClosed: boolean): MapNode[] {
  const byNumber = new Map(
    source.findings.map((finding) => [finding.number, finding])
  )
  const premises = acyclicPremises(byNumber, showsClosed)
  const isShown = (number: number) =>
    showsClosed || byNumber.get(number)?.status !== "closed"

  // What a hidden finding was based on takes its place.
  const known = new Map<number, number[]>()
  const standingFor = (number: number): number[] => {
    if (isShown(number)) return [number]
    let found = known.get(number)
    if (!found) {
      found = [...new Set(premises.get(number)?.flatMap(standingFor))]
      known.set(number, found)
    }
    return found
  }
  const idsOf = (numbers: number[]) => {
    const ids = [...new Set(numbers.flatMap(standingFor))]
    return ids.length > 0
      ? ids.sort((a, b) => a - b).map(String)
      : [challengeNodeId]
  }

  const challenge: MapNode = {
    kind: "challenge",
    id: challengeNodeId,
    premises: [],
    connection: source.connection,
    files: organizerFiles(source),
  }
  const findings = [...byNumber.values()]
    .filter(({ number }) => isShown(number))
    .sort((a, b) => a.number - b.number)
    .map(
      (finding): MapNode => ({
        kind: "finding",
        id: String(finding.number),
        premises: idsOf(premises.get(finding.number) ?? []),
        finding,
        isPremiseOverturned: finding.based_on.some(
          (number) => byNumber.get(number)?.overturned
        ),
      })
    )

  const groups = new Map<string, MapNode & { kind: "flags" }>()
  for (const flag of source.flags) {
    const flagPremises = idsOf(
      flag.based_on.filter((number) => byNumber.has(number))
    )
    const key = `flags ${flag.status} ${flagPremises.join()}`
    const group = groups.get(key)
    if (group) group.flags.push(flag)
    else {
      groups.set(key, {
        kind: "flags",
        id: key,
        premises: flagPremises,
        status: flag.status,
        flags: [flag],
      })
    }
  }

  return [challenge, ...findings, ...groups.values()]
}

/** A hidden duplicate says what its original says, so that one takes its place. */
function premisesOf(
  { status, verdicts, based_on }: Finding,
  showsClosed: boolean
) {
  const isHidden = status === "closed" && !showsClosed
  const original = isHidden && effectiveVerdict(verdicts)?.duplicate_of
  return original ? [original] : based_on
}

/**
 * A finding is based on earlier ones only, but the original of a duplicate can be a later one.
 * The walk starts at the latest, so that the link of the duplicate is the one that gets dropped.
 */
function acyclicPremises(findings: Map<number, Finding>, showsClosed: boolean) {
  const premises = new Map<number, number[]>()
  const open = new Set<number>()
  const walk = (finding: Finding) => {
    if (premises.has(finding.number)) return
    open.add(finding.number)
    const kept: number[] = []
    for (const number of premisesOf(finding, showsClosed)) {
      const premise = findings.get(number)
      if (!premise || open.has(number)) continue
      walk(premise)
      kept.push(number)
    }
    open.delete(finding.number)
    premises.set(finding.number, kept)
  }
  for (const number of [...findings.keys()].sort((a, b) => b - a)) {
    walk(findings.get(number) as Finding)
  }
  return premises
}

const organizerFiles = ({ attachments }: Source) =>
  attachments
    .filter(({ source }) => source === "challenge")
    .map(({ name }) => name)

/** The node to read first: a flag to check, or else the newest finding, an unverified one if there is one. */
export function focusOf(nodes: MapNode[]) {
  const toCheck = nodes.findLast(
    (node) => node.kind === "flags" && node.status === "unsubmitted"
  )
  const toVerify = nodes.findLast(
    (node) => node.kind === "finding" && node.finding.status === "open"
  )
  const newest = nodes.findLast(({ kind }) => kind === "finding")
  return (toCheck ?? toVerify ?? newest)?.id ?? challengeNodeId
}

/** What leads to a node and what follows from it, the node included in both. */
export function lineOf(nodes: MapNode[], id: string) {
  const followers = new Map<string, string[]>()
  const premises = new Map(nodes.map((node) => [node.id, node.premises]))
  for (const node of nodes) {
    for (const premise of node.premises) {
      const list = followers.get(premise)
      if (list) list.push(node.id)
      else followers.set(premise, [node.id])
    }
  }
  const reach = (next: Map<string, string[]>) => {
    const reached = new Set([id])
    for (const each of reached) {
      for (const other of next.get(each) ?? []) reached.add(other)
    }
    return reached
  }
  return { before: reach(premises), after: reach(followers) }
}
