import { useState } from "react"
import { Link, useLocation } from "react-router"

import { DownloadWriteups } from "@/components/download-writeups"
import { PageContent } from "@/components/page-content"
import { PageHeading } from "@/components/page-heading"
import { PrintWriteups } from "@/components/print-writeups"
import { RefreshFailure } from "@/components/refresh-failure"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { WriteupList } from "@/components/writeup-list"
import { WriteupPreview } from "@/components/writeup-preview"
import { useCompetition } from "@/hooks/use-competition"
import { useText } from "@/i18n/language"

const tabs = ["challenges", "preview"] as const

/** The writeups of a competition, one by one and collected. */
export function Writeups() {
  const text = useText()
  const { competition, board } = useCompetition()
  const { challenges, refresh, refreshFailure } = board
  const { search, state } = useLocation()
  const params = new URLSearchParams(search)
  const current = params.get("tab") === "preview" ? "preview" : "challenges"
  const [shownDocument, setShownDocument] = useState<HTMLElement | null>(null)

  /** Keeps the filter of the list, which the preview does not have. */
  function searchFor(tab: (typeof tabs)[number]) {
    const next = new URLSearchParams(params)
    if (tab === "preview") next.set("tab", tab)
    else next.delete("tab")
    return next.toString()
  }

  return (
    <PageContent>
      <div className="flex flex-col gap-4">
        {/* The heading and the tabs end where the list does, and stay there for the wider preview. */}
        <div className="flex max-w-table flex-wrap items-center justify-between gap-x-4 gap-y-4">
          <PageHeading>{text.writeup.list.title}</PageHeading>
          <div className="flex gap-2">
            {shownDocument && <PrintWriteups shown={shownDocument} />}
            {challenges.some(({ writeup }) => writeup) && (
              <DownloadWriteups competitionId={competition.id} />
            )}
          </div>
        </div>
        {refreshFailure && (
          <RefreshFailure failure={refreshFailure} onRetry={refresh} />
        )}
        <Tabs value={current} className="min-w-0 gap-4">
          <TabsList
            variant="line"
            className="w-full max-w-table justify-start rounded-none border-b p-0 group-data-horizontal/tabs:h-auto"
          >
            {tabs.map((tab) => (
              <TabsTrigger
                key={tab}
                value={tab}
                nativeButton={false}
                render={<Link to={{ search: searchFor(tab) }} state={state} />}
                className="h-9 max-md:h-10 flex-none rounded-sm px-2 group-data-horizontal/tabs:after:bottom-0 focus-visible:ring-inset"
              >
                {text.writeup.list.tabs[tab]}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent
            value="challenges"
            className="flex max-w-table flex-col gap-4"
          >
            <WriteupList />
          </TabsContent>
          <TabsContent value="preview">
            <WriteupPreview documentRef={setShownDocument} />
          </TabsContent>
        </Tabs>
      </div>
    </PageContent>
  )
}
