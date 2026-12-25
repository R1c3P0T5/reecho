import { useLocation } from "react-router"

import type { FullChallenge } from "@/api"
import { linkedFinding, namesComment } from "@/findings"

export type ChallengeTab = "discussion" | "findings" | "writeup" | "activity"

const name = "tab"

/** The tab of a challenge page that its address names, directly or by what it links to. */
export function useChallengeTab(challenge: FullChallenge) {
  const { search, hash } = useLocation()
  const { findings, comments, writeup, state } = challenge
  const tabs: ChallengeTab[] = [
    "discussion",
    "findings",
    ...(writeup || state === "solved" ? (["writeup"] as const) : []),
    "activity",
  ]
  const params = new URLSearchParams(search)

  function current(): ChallengeTab {
    if (linkedFinding(findings, hash)) return "findings"
    if (namesComment(hash, comments)) return "discussion"
    return tabs.find((each) => each === params.get(name)) ?? "discussion"
  }

  /** Where a tab is, without what the hash of this address names. */
  function searchFor(tab: ChallengeTab) {
    const next = new URLSearchParams(search)
    if (tab === "discussion") next.delete(name)
    else next.set(name, tab)
    return next.toString()
  }

  return { tabs, current: current(), searchFor }
}
