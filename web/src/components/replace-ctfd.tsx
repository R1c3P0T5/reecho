import { useState } from "react"

import {
  type CTFdSource,
  type CTFdSourceInput,
  getCTFdOverview,
  RequestError,
} from "@/api"
import { CTFdForm } from "@/components/ctfd-form"
import { PageHeading } from "@/components/page-heading"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

/** What a captain sees of a connection, to tell whether someone else has replaced it. */
const settingsOf = (source: CTFdSource | null) =>
  source &&
  JSON.stringify([
    source.url,
    source.account,
    source.credential_kind,
    source.interval_minutes,
  ])

type Props = {
  competitionId: string
  current: CTFdSource | null
  onChangedElsewhere: () => Promise<void>
  onSubmit: (input: CTFdSourceInput) => Promise<void>
  onCancel: () => void
}

/** Keeps the form as it was opened, and tells of a change before it overwrites one. */
export function ReplaceCTFd({
  competitionId,
  current,
  onChangedElsewhere,
  onSubmit,
  onCancel,
}: Props) {
  const text = useText().ctfd
  const [original] = useState(current)
  const changed = settingsOf(current) !== settingsOf(original)

  async function saveUnlessChanged(input: CTFdSourceInput) {
    // The event of a change can still be on its way.
    const latest = (await getCTFdOverview(competitionId)).connection
    if (settingsOf(latest) !== settingsOf(current)) {
      await onChangedElsewhere()
      throw new RequestError(409, "platform_connection_replaced")
    }
    await onSubmit(input)
  }

  return (
    <div className="page-main">
      <PageHeading>{original ? text.change : text.none.connect}</PageHeading>
      <div role="status" className="wrap-anywhere text-pretty empty:-mt-8">
        {changed &&
          (current ? (
            <UntrustedText>{text.changedElsewhere(current.url)}</UntrustedText>
          ) : (
            text.removedElsewhere
          ))}
      </div>
      <CTFdForm
        source={original}
        onSubmit={saveUnlessChanged}
        onCancel={onCancel}
      />
    </div>
  )
}
