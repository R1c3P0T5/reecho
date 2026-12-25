import type { ReactNode } from "react"

import type { AttachmentSource, FullChallenge } from "@/api"
import { AttachmentItem } from "@/components/attachment-item"
import { AttachmentList } from "@/components/attachment-list"
import { TitledSection } from "@/components/titled-section"
import { useText } from "@/i18n/language"

type Props = {
  challenge: FullChallenge
  source: AttachmentSource
  /** Asks for the challenge again, which has a new file. */
  onUploaded: () => Promise<void>
  /** What adds files here. */
  action?: ReactNode
  hint?: ReactNode
  /** Takes over the focus when the row of an upload goes away with it. */
  elementToFocus?: () => HTMLElement | null
}

export function AttachmentSection({ action, ...list }: Props) {
  const text = useText().attachments
  return (
    <TitledSection title={text.titles[list.source]} action={action}>
      <AttachmentList
        {...list}
        item={AttachmentItem}
        whenEmpty={
          <p className="text-muted-foreground">{text.none[list.source]}</p>
        }
        className="pt-2"
      />
    </TitledSection>
  )
}
