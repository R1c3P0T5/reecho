import { PlusIcon } from "lucide-react"
import { useId } from "react"

import type { FullChallenge } from "@/api"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { FlagList } from "@/components/flag-list"
import { NewFlag } from "@/components/new-flag"
import { TitledSection } from "@/components/titled-section"
import { Button } from "@/components/ui/button"
import { flagsHeadingId } from "@/flags"
import { useFlagControl } from "@/hooks/use-flag-control"
import { useText } from "@/i18n/language"

/** The flags of a challenge, which a member submits to the CTF. */
export function Flags({ challenge }: { challenge: FullChallenge }) {
  const text = useText()
  const { isAdding, openFlagForm } = useFlagControl()
  const buttonId = useId()
  return (
    <TitledSection
      title={text.flags}
      headingId={flagsHeadingId}
      action={
        !isAdding && (
          <ChallengeFieldset>
            <Button
              id={buttonId}
              variant="outline"
              size="sm"
              className="border-input"
              onClick={openFlagForm}
            >
              <PlusIcon data-icon="inline-start" />
              {text.newFlag}
            </Button>
          </ChallengeFieldset>
        )
      }
    >
      {isAdding && (
        <div className="pt-2">
          <NewFlag
            challenge={challenge}
            button={() => document.getElementById(buttonId)}
          />
        </div>
      )}
      {challenge.flags.length > 0 ? (
        <FlagList challenge={challenge} />
      ) : (
        <p className="pt-2 text-muted-foreground">{text.noFlags}</p>
      )}
    </TitledSection>
  )
}
