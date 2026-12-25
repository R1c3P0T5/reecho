import type { RequestError } from "@/api"
import { type Loaded, settle } from "@/loaded"
import { eventCount } from "@/team-events"

type Load<Argument, Value> = (argument: Argument) => Promise<Value>

const keyOf = (argument: unknown) => JSON.stringify(argument)

export const appRouteId = "app"

/** How long a page waits for what it can also show later. */
const latestMs = 1000

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** What the server answered for a page before it opened. */
export class PageAnswers {
  /** The user that the answers are for. */
  readonly userId?: string
  /** Unset for a page outside a competition. */
  competitionId?: string
  /** Why the competition of the page could not be told. */
  failure?: RequestError
  readonly #eventsBefore = eventCount()
  #answers: { load: unknown; key: string; loaded: Loaded<unknown> }[] = []
  #isDiscarded = false

  constructor(userId?: string) {
    this.userId = userId
  }

  /** Requests what useLoaded() takes for the same function and an equal argument. */
  async request<Argument, Value>(
    load: Load<Argument, Value>,
    argument: Argument
  ) {
    const loaded = await settle(load(argument))
    if (!this.#isDiscarded) {
      this.#answers.push({ load, key: keyOf(argument), loaded })
    }
    return loaded
  }

  /** Requests what can come after the page has opened. A component without the answer requests it itself. */
  async requestBriefly<Argument, Value>(
    load: Load<Argument, Value>,
    argument: Argument
  ) {
    await Promise.race([this.request(load, argument), sleep(latestMs)])
  }

  find<Argument, Value>(load: Load<Argument, Value>, argument: Argument) {
    const key = keyOf(argument)
    const answer = this.#answers.find(
      (each) => each.load === load && each.key === key
    )
    return answer?.loaded as Loaded<Value> | undefined
  }

  /** Whether an event came since, which the answers can lack. */
  isOutdated = () => eventCount() !== this.#eventsBefore

  /** What opens later must ask the server again. */
  discard() {
    this.#isDiscarded = true
    this.#answers = []
  }
}
