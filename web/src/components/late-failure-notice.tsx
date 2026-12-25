import { useContext } from "react"

import { ItemNotice } from "@/components/item-notice"
import { LateFailureContext } from "@/hooks/use-late-failure"
import { describeFailure } from "@/i18n/describe-failure"
import { useText } from "@/i18n/language"

/** Tells that a change failed after the user had left its page. */
export function LateFailureNotice() {
  const text = useText()
  const { failed, setFailed } = useContext(LateFailureContext)
  if (!failed) return null
  const { item, failure } = failed
  return (
    <ItemNotice
      itemName={item.name}
      message={
        failure.code === "version_conflict"
          ? text.notSavedAfterChange
          : describeFailure(failure, text)
      }
      onDismiss={() => setFailed(undefined)}
    />
  )
}
