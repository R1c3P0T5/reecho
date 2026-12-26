import type { ReactNode } from "react"

import { isGone } from "@/api"
import { PageContent } from "@/components/page-content"
import { PageHeading } from "@/components/page-heading"
import { PageNotFound } from "@/components/page-not-found"
import { WhenLoaded } from "@/components/when-loaded"
import type { Loaded } from "@/loaded"

type Props<Value> = {
  loaded: Loaded<Value>
  onRetry: () => void
  /** Stands over the loading and the failure of a page that has a known heading. */
  heading?: string
  children: (value: Value) => ReactNode
}

/** Shows a page once it has what it is about, or that there is no such page. */
export function WhenPageLoaded<Value>({ heading, ...page }: Props<Value>) {
  const { loaded } = page
  if (loaded.state === "failed" && isGone(loaded.failure)) {
    return (
      <PageContent>
        <PageNotFound />
      </PageContent>
    )
  }
  if (heading && loaded.state !== "loaded") {
    return (
      <PageContent>
        <PageHeading>{heading}</PageHeading>
        <WhenLoaded {...page} />
      </PageContent>
    )
  }
  return <WhenLoaded {...page} className="not-has-[h1]:p-4" />
}
