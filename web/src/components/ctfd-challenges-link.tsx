import { OutsideLink } from "@/components/outside-link"
import { useCTFdChallengesAddress } from "@/hooks/use-ctfd-challenges-address"
import { useText } from "@/i18n/language"

/** Leads to the challenges on the CTFd that is connected to the competition. */
export function CTFdChallengesLink({
  competitionId,
}: {
  competitionId: string
}) {
  const text = useText().attachments
  const address = useCTFdChallengesAddress(competitionId)
  if (!address) return null
  return (
    <p>
      <OutsideLink url={address}>{text.openCTFd}</OutsideLink>
    </p>
  )
}
