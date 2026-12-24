import type { Challenge, ClaimDetails } from "@/api"
import { activeClaims } from "@/claims"
import { ClaimForm } from "@/components/claim-form"
import { ClaimItem } from "@/components/claim-item"
import { TitledDialog } from "@/components/titled-dialog"
import { UntrustedText } from "@/components/untrusted-text"
import { cardOrHeading } from "@/hooks/use-card-focus"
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
      elementToFocus={() => cardOrHeading(challenge.id)}
    >
      <p className="wrap-anywhere font-medium">
        <UntrustedText>{challenge.name}</UntrustedText>
      </p>
      {claims.length > 0 && (
        <section className="flex flex-col gap-1">
          <h3 className="font-medium">{text.workingNow}</h3>
          <ul className="flex flex-col gap-2 text-muted-foreground">
            {claims.map((claim) => (
              <ClaimItem key={claim.id} claim={claim} />
            ))}
          </ul>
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
