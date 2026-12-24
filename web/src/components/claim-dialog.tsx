import type { Challenge, ClaimDetails, Finding } from "@/api"
import { activeClaims } from "@/claims"
import { ClaimForm } from "@/components/claim-form"
import { DeadEnds } from "@/components/dead-ends"
import { FailureMessage } from "@/components/failure-message"
import { TitledDialog } from "@/components/titled-dialog"
import { UntrustedText } from "@/components/untrusted-text"
import { WorkingMembers } from "@/components/working-members"
import type { ElementToFocus } from "@/hooks/use-claim-control"
import { useFindings } from "@/hooks/use-findings"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"

type Props = {
  challenge: Challenge
  /** Loaded for the dialog where the page does not have them. */
  findings?: Finding[]
  /** The number of the finding that the work is about. */
  finding?: number
  elementToFocus: ElementToFocus
  open: boolean
  onClose: () => void
  onSubmit: (work: ClaimDetails) => Promise<void>
}

/** Asks what the user works on, next to what the others work on. */
export function ClaimDialog({
  challenge,
  findings,
  finding,
  elementToFocus,
  open,
  onClose,
  onSubmit,
}: Props) {
  const text = useText()
  const claiming = {
    challenge,
    finding,
    onSubmit: async (work: ClaimDetails) => {
      await onSubmit(work)
      onClose()
    },
  }
  return (
    <TitledDialog
      title={text.workTitle}
      open={open}
      onOpenChange={onClose}
      elementToFocus={elementToFocus}
    >
      <p className="wrap-anywhere font-medium">
        <UntrustedText>{challenge.name}</UntrustedText>
      </p>
      {findings ? (
        <Claiming findings={findings} {...claiming} />
      ) : (
        <ClaimingWithoutFindings {...claiming} />
      )}
    </TitledDialog>
  )
}

type ClaimingProps = {
  challenge: Challenge
  findings: Finding[]
  finding?: number
  onSubmit: (work: ClaimDetails) => Promise<void>
}

/** Loads the findings anew each time the dialog opens. */
function ClaimingWithoutFindings(props: Omit<ClaimingProps, "findings">) {
  const text = useText()
  const { loaded } = useFindings(props.challenge.id)
  return (
    <>
      {loaded.state === "failed" && (
        <FailureMessage
          failure={loaded.failure}
          operation={text.findingsNotLoaded}
        />
      )}
      <Claiming
        {...props}
        findings={loaded.state === "loaded" ? loaded.value : []}
      />
    </>
  )
}

function Claiming({ challenge, findings, finding, onSubmit }: ClaimingProps) {
  const text = useText()
  const claims = activeClaims(challenge.claims, useNow())
  return (
    <>
      {claims.length > 0 && (
        <section className="flex flex-col gap-1">
          <h3 className="font-medium">{text.workingNow}</h3>
          <WorkingMembers claims={claims} />
        </section>
      )}
      <DeadEnds findings={findings} />
      <ClaimForm findings={findings} finding={finding} onSubmit={onSubmit} />
    </>
  )
}
