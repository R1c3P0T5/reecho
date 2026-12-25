import { useMemo } from "react"

import { getCTFdOverview } from "@/api"
import { useLoaded } from "@/hooks/use-loaded"
import { webAddress } from "@/web-address"

/** Where the CTFd that is connected to the competition lists its challenges, or null. */
export function useCTFdChallengesAddress(competitionId: string) {
  const { loaded } = useLoaded(getCTFdOverview, competitionId)
  const source = loaded.state === "loaded" ? loaded.value.connection : null
  return useMemo(() => {
    const address = source && webAddress(source.url)
    // A CTFd can live below a path, which a relative address keeps only after a slash.
    return address && new URL("challenges", address.href.replace(/\/?$/, "/"))
  }, [source])
}
