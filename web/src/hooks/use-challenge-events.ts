import { useEffect, useState } from "react"

import {
  type EventPage,
  type FullChallenge,
  getChallengeEvents,
  type RequestError,
} from "@/api"
import { withNewest, withOlder } from "@/challenge-events"
import type { Loaded } from "@/loaded"

const newestCount = 20
const olderCount = 50

export const loadNewestEvents = (challengeId: string) =>
  getChallengeEvents(challengeId, newestCount)

/** Asks for new events whenever the page has a new answer for the challenge. */
export function useChallengeEvents(challenge: FullChallenge) {
  const { id } = challenge
  const [loaded, setLoaded] = useState<Loaded<EventPage>>({ state: "loading" })
  const [attempt, setAttempt] = useState(0)
  const [failure, setFailure] = useState<RequestError>()
  const [pending, setPending] = useState(false)

  // biome-ignore lint/correctness/useExhaustiveDependencies: every new answer can follow a new event
  useEffect(() => {
    loadNewestEvents(id).then(
      (newest) =>
        setLoaded((current) => ({
          state: "loaded",
          value:
            current.state === "loaded"
              ? withNewest(current.value, newest)
              : newest,
        })),
      (error) =>
        setLoaded((current) =>
          current.state === "loaded"
            ? current
            : { state: "failed", failure: error }
        )
    )
  }, [id, challenge, attempt])

  function retry() {
    setLoaded({ state: "loading" })
    setAttempt(attempt + 1)
  }

  /** Gives the first of the events that it adds. */
  async function loadOlder() {
    if (loaded.state !== "loaded" || pending) return
    const last = loaded.value.events.at(-1)
    if (!last) return
    setPending(true)
    setFailure(undefined)
    try {
      const older = await getChallengeEvents(id, olderCount, last.seq)
      setLoaded((current) =>
        current.state === "loaded"
          ? { state: "loaded", value: withOlder(current.value, last, older) }
          : current
      )
      return older.events[0]
    } catch (error) {
      setFailure(error as RequestError)
    } finally {
      setPending(false)
    }
  }

  return { loaded, retry, loadOlder, pending, failure }
}
