import type { ReactNode } from "react"

import { PageTitle } from "@/components/page-title"

type Props = {
  title: string
  heading?: string
  description: string
  children: ReactNode
}

export function CenteredPage({
  title,
  heading = title,
  description,
  children,
}: Props) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-8">
      <PageTitle page={title} />
      <div className="flex w-full max-w-80 flex-col gap-6 pb-[8vh]">
        <div className="flex flex-col gap-1">
          <h1 className="font-semibold text-xl leading-7">{heading}</h1>
          <p
            id="page-description"
            className="wrap-anywhere text-pretty text-muted-foreground"
          >
            {description}
          </p>
        </div>
        {children}
      </div>
    </main>
  )
}
