import { useId } from "react"

import { ConnectionLine } from "@/components/connection-line"
import { useText } from "@/i18n/language"

export function Connection({ connection }: { connection: string }) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="rounded-md bg-card px-3">
      <h2 id={headingId} className="sr-only">
        {useText().connection}
      </h2>
      <ConnectionLine connection={connection} />
    </section>
  )
}
