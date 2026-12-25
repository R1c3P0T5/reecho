import type { ReactNode } from "react"

import { isGone } from "@/api"
import { PageContent } from "@/components/page-content"
import { PageNotFound } from "@/components/page-not-found"
import { WhenLoaded } from "@/components/when-loaded"
import type { Loaded } from "@/loaded"

type Props<Value> = {
  loaded: Loaded<Value>
  onRetry: () => void
  children: (value: Value) => ReactNode
}

/** Shows a page once it has what it is about, or that there is no such page. */
export function WhenPageLoaded<Value>(page: Props<Value>) {
  const { loaded } = page
  return loaded.state === "failed" && isGone(loaded.failure) ? (
    <PageContent>
      <PageNotFound />
    </PageContent>
  ) : (
    <WhenLoaded {...page} className="not-has-[h1]:p-4" />
  )
}
