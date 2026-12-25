import type { FullChallenge } from "@/api"
import { FlagList } from "@/components/flag-list"
import { TitledSection } from "@/components/titled-section"
import { useText } from "@/i18n/language"

/** The flags of a challenge, which a member submits to the CTF. */
export function Flags({ challenge }: { challenge: FullChallenge }) {
  const text = useText()
  return (
    <TitledSection title={text.flags}>
      {challenge.flags.length > 0 ? (
        <FlagList challenge={challenge} />
      ) : (
        <p className="pt-2 text-muted-foreground">{text.noFlags}</p>
      )}
    </TitledSection>
  )
}
