import { Fragment } from "react"

import { UntrustedText } from "@/components/untrusted-text"

type Props = {
  /** Holds the key of a name in braces where the name goes. */
  sentence: string
  names: Record<string, string | undefined>
}

export function NamedSentence({ sentence, names }: Props) {
  // Splitting before any name goes in keeps a name from being read as a key.
  return sentence.split(/\{(\w+)\}/).map((part, index) => {
    const isKey = index % 2 === 1
    return (
      // biome-ignore lint/suspicious/noArrayIndexKey: the parts keep their order
      <Fragment key={index}>
        {isKey ? (
          <span className="font-medium">
            <UntrustedText>{names[part] ?? "?"}</UntrustedText>
          </span>
        ) : (
          part
        )}
      </Fragment>
    )
  })
}
