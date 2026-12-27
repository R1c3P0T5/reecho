import { type ComponentProps, useEffect, useState } from "react"

import { type CTFtimeEvent, getCTFtimeLogoHash } from "@/api"
import type { LogoField } from "@/components/logo-field"

type Logo = Pick<ComponentProps<typeof LogoField>, "competition" | "choice">

/**
 * The number of the event, once its logo is known to be usable and to differ
 * from the one in the form.
 */
export function useOfferedLogo(
  event: CTFtimeEvent | undefined,
  { competition, choice }: Logo
) {
  const number = event?.has_logo ? event.number : undefined
  const [read, setRead] = useState<{ number: number; hash: string | null }>()

  useEffect(() => {
    if (number === undefined) return
    let isCurrent = true
    getCTFtimeLogoHash(competition.team, number).then((hash) => {
      if (isCurrent) setRead({ number, hash })
    })
    return () => {
      isCurrent = false
    }
  }, [competition.team, number])

  if (number === undefined) return { isLoading: false }
  if (read?.number !== number) return { isLoading: true }
  const isInForm =
    choice === undefined
      ? read.hash === competition.logo
      : choice !== null && "event" in choice && choice.event === number
  return {
    isLoading: false,
    number: read.hash !== null && !isInForm ? number : undefined,
  }
}
