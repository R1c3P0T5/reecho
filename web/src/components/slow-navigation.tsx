import { useEffect, useState } from "react"
import { useNavigation } from "react-router"

import { Spinner } from "@/components/ui/spinner"
import { useText } from "@/i18n/language"

const slowMs = 300

/** Tells that the next page takes a while. The current one stays until then. */
export function SlowNavigation() {
  const isUnderWay = useNavigation().state !== "idle"
  return isUnderWay && <SlowNotice />
}

function SlowNotice() {
  const text = useText()
  const [isSlow, setIsSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), slowMs)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div role="status">
      {isSlow && (
        <p className="mx-auto flex w-fit items-center gap-2 rounded-md border floating-popover border-input px-3 py-2 shadow-xl">
          <Spinner aria-hidden="true" />
          {text.loading}
        </p>
      )}
    </div>
  )
}
