import { getCTFdOverview } from "@/api"
import { OutsideLink } from "@/components/outside-link"
import { useLoaded } from "@/hooks/use-loaded"
import { useText } from "@/i18n/language"
import { webAddress } from "@/web-address"

/** Leads to the challenges on the CTFd that is connected to the competition. */
export function CTFdChallengesLink({
  competitionId,
}: {
  competitionId: string
}) {
  const text = useText().attachments
  const { loaded } = useLoaded(getCTFdOverview, competitionId)
  const source = loaded.state === "loaded" ? loaded.value.source : null
  const address = source && webAddress(source.url)
  if (!address) return null
  // A CTFd can live below a path, which a relative address keeps only after a slash.
  const base = address.href.replace(/\/?$/, "/")
  return (
    <p>
      <OutsideLink url={new URL("challenges", base)}>
        {text.openCTFd}
      </OutsideLink>
    </p>
  )
}
