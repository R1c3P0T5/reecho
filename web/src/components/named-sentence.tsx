import { Fragment } from "react"

import { MemberCard } from "@/components/member-card"
import { UntrustedText } from "@/components/untrusted-text"

type Props = {
  /** Holds the key of a name in braces where the name goes. */
  sentence: string
  names: Record<string, string | undefined>
  /** The keys that name a member, whose card the name then opens. */
  memberIds?: Record<string, string | undefined>
}

export function NamedSentence({ sentence, names, memberIds }: Props) {
  // Splitting before any name goes in keeps a name from being read as a key.
  return sentence.split(/\{(\w+)\}/).map((part, index) => {
    const isKey = index % 2 === 1
    return (
      // biome-ignore lint/suspicious/noArrayIndexKey: the parts keep their order
      <Fragment key={index}>
        {isKey ? (
          <MemberCard userId={memberIds?.[part]}>
            <span className="font-medium">
              <UntrustedText>{names[part] ?? "?"}</UntrustedText>
            </span>
          </MemberCard>
        ) : (
          part
        )}
      </Fragment>
    )
  })
}
