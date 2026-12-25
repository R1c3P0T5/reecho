import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react"
import { useRevalidator, useRouteLoaderData } from "react-router"

import type { Loaded } from "@/loaded"
import { appRouteId, PageAnswers } from "@/page-answers"
import { requestPageReload } from "@/page-reload"

/** What the server answered for the page before it opened. */
export const PageAnswersContext = createContext(new PageAnswers())

export const usePageAnswers = () => useContext(PageAnswersContext)

/** Starts with what the page was opened with, for a component that then asks the server itself. */
export function useFirstAnswer<Argument, Value>(
  load: (argument: Argument) => Promise<Value>,
  argument: Argument
) {
  const page = usePageAnswers()
  return useState<Loaded<Value>>(
    () => page.find(load, argument) ?? { state: "loading" }
  )
}

/** Requests again what the page was opened with. */
export function usePageReload() {
  const { revalidate, state } = useRevalidator()
  const reload = useCallback(() => {
    requestPageReload()
    return revalidate()
  }, [revalidate])
  return { reload, isReloading: state === "loading" }
}

/** Gives what the router has loaded for the page since the user logged in, unset until then. */
export function useAnswersFor(userId: string) {
  const loaded = useRouteLoaderData<PageAnswers | null>(appRouteId)
  const { reload } = usePageReload()
  const [beforeLogin] = useState(loaded)
  const isForUser = loaded !== beforeLogin && loaded?.userId === userId
  const answers = isForUser ? loaded : undefined

  useEffect(() => {
    if (!loaded || loaded !== answers) reload()
  }, [loaded, answers, reload])

  // Runs after the effects of the page, whose components have taken theirs.
  useEffect(() => answers?.discard(), [answers])

  return answers
}
