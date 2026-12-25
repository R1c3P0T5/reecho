import type { FullChallenge } from "@/api"
import { OutsideLink } from "@/components/outside-link"
import { useCTFdChallengesAddress } from "@/hooks/use-ctfd-challenges-address"
import { useText } from "@/i18n/language"

/** Says that the details of a challenge come from CTFd, and what keeps CTFd from showing all of them. */
export function CTFdOrigin({ challenge }: { challenge: FullChallenge }) {
  const text = useText().ctfd.origin
  const list = useCTFdChallengesAddress(challenge.competition)
  let link: URL | undefined
  if (list && challenge.external_id !== null) {
    link = new URL(list)
    // The themes of CTFd open the challenge whose ID follows the last "-".
    link.hash = `${encodeURIComponent(challenge.name)}-${challenge.external_id}`
  }
  return (
    <span>
      {link ? <OutsideLink url={link}>{text.open}</OutsideLink> : text.from}
      {challenge.locked && ` · ${text.locked}`}
      {challenge.missing_on_platform_since && ` · ${text.missing}`}
    </span>
  )
}
