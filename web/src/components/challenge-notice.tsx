import { Notice } from "@/components/notice"
import { UntrustedText } from "@/components/untrusted-text"

type Props = {
  challengeName: string
  message: string
  onDismiss: () => void
}

/** Tells what went wrong with a challenge. */
export function ChallengeNotice({ challengeName, message, onDismiss }: Props) {
  return (
    <Notice role="alert" onDismiss={onDismiss}>
      <p className="font-medium">
        <UntrustedText>{challengeName}</UntrustedText>
      </p>
      <p>{message}</p>
    </Notice>
  )
}
