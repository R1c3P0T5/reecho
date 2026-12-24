import type { Challenge, ClaimDetails } from "@/api"
import { activeClaims } from "@/claims"
import { ClaimForm } from "@/components/claim-form"
import { TitledDialog } from "@/components/titled-dialog"
import { UntrustedText } from "@/components/untrusted-text"
import { WorkingMembers } from "@/components/working-members"
import { cardMenuButton } from "@/hooks/use-card-focus"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"

type Props = {
  challenge: Challenge
  open: boolean
  onClose: () => void
  onSubmit: (work: ClaimDetails) => Promise<void>
}

/** Asks what the user works on, next to what the others work on. */
export function ClaimDialog({ challenge, open, onClose, onSubmit }: Props) {
  const text = useText()
  const claims = activeClaims(challenge.claims, useNow())
  return (
    <TitledDialog
      title={text.workTitle}
      open={open}
      onOpenChange={onClose}
      // Starting the work can move the card, which gets a new button there.
      elementToFocus={() => cardMenuButton(challenge.id)}
    >
      <p className="wrap-anywhere font-medium">
        <UntrustedText>{challenge.name}</UntrustedText>
      </p>
      {claims.length > 0 && (
        <section className="flex flex-col gap-1">
          <h3 className="font-medium">{text.workingNow}</h3>
          <WorkingMembers claims={claims} />
        </section>
      )}
      <ClaimForm
        onSubmit={async (work) => {
          await onSubmit(work)
          onClose()
        }}
      />
    </TitledDialog>
  )
}
