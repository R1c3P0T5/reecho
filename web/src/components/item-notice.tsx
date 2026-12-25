import { Notice } from "@/components/notice"
import { UntrustedText } from "@/components/untrusted-text"

type Props = {
  itemName: string
  message: string
  onDismiss: () => void
}

/** Tells what went wrong with an item of the team. */
export function ItemNotice({ itemName, message, onDismiss }: Props) {
  return (
    <Notice role="alert" onDismiss={onDismiss}>
      <p className="font-medium">
        <UntrustedText>{itemName}</UntrustedText>
      </p>
      <p>{message}</p>
    </Notice>
  )
}
