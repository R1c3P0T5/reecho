import type { FullChallenge } from "@/api"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { FlagList } from "@/components/flag-list"
import { TitledSection } from "@/components/titled-section"
import { Button } from "@/components/ui/button"
import { flagsHeadingId } from "@/flags"
import { useFlagControl } from "@/hooks/use-flag-control"
import { useText } from "@/i18n/language"

/** The flags of a challenge, which a member submits to the CTF. */
export function Flags({ challenge }: { challenge: FullChallenge }) {
  const text = useText()
  const { openFlagForm } = useFlagControl()
  return (
    <TitledSection
      title={text.flags}
      headingId={flagsHeadingId}
      action={
        <ChallengeFieldset>
          <Button
            variant="outline"
            size="sm"
            className="border-input"
            onClick={openFlagForm}
          >
            {text.newFlag}
          </Button>
        </ChallengeFieldset>
      }
    >
      {challenge.flags.length > 0 ? (
        <FlagList challenge={challenge} />
      ) : (
        <p className="pt-2 text-muted-foreground">{text.noFlags}</p>
      )}
    </TitledSection>
  )
}
