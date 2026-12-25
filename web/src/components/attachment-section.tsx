import type { ReactNode } from "react"

import type { AttachmentSource, FullChallenge } from "@/api"
import { AttachmentItem } from "@/components/attachment-item"
import { ShowAll } from "@/components/show-all"
import { TitledSection } from "@/components/titled-section"
import { useShortened } from "@/hooks/use-shortened"
import { useText } from "@/i18n/language"

const mostShown = 5

type Props = {
  challenge: FullChallenge
  source: AttachmentSource
  /** What else there is to tell about the files, below them. */
  children?: ReactNode
}

/** The files of a challenge from one source. */
export function AttachmentSection({ challenge, source, children }: Props) {
  const text = useText().attachments
  const attachments = challenge.attachments.filter(
    (attachment) => attachment.source === source
  )
  const { shown, toggle } = useShortened(attachments, mostShown)
  return (
    <TitledSection title={text.titles[source]}>
      <div className="flex flex-col gap-2 pt-2">
        {attachments.length > 0 ? (
          <ul className="divide-y">
            {shown.map((attachment) => (
              <AttachmentItem key={attachment.id} attachment={attachment} />
            ))}
          </ul>
        ) : (
          // What else there is names files of its own.
          !children && (
            <p className="text-muted-foreground">{text.none[source]}</p>
          )
        )}
        {toggle && <ShowAll {...toggle} />}
        {children}
      </div>
    </TitledSection>
  )
}
