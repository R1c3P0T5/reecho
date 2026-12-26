import { Link } from "react-router"

import type { BoardChallenge, WriteupDocumentSection } from "@/api"
import { UntrustedText } from "@/components/untrusted-text"
import { showSection } from "@/hooks/use-section-anchors"
import { useText } from "@/i18n/language"

type Props = {
  sections: WriteupDocumentSection[]
  /** Name and categorize the sections. */
  challenges: BoardChallenge[]
}

/** Leads to each challenge of the collected writeups, by category. */
export function WriteupContents({ sections, challenges }: Props) {
  const text = useText().writeup.list
  const byId = new Map(challenges.map((each) => [each.id, each]))
  const entries = sections.flatMap(({ anchor, challenge }) => {
    const listed = byId.get(challenge)
    return listed ? [{ anchor, challenge: listed }] : []
  })
  const categories = [
    ...new Set(entries.map(({ challenge }) => challenge.category)),
  ]
  return (
    <nav aria-label={text.contents} className="hidden flex-col gap-4 xl:flex">
      {categories.map((category) => (
        <div key={category} className="flex flex-col">
          {category && (
            <h2 className="wrap-anywhere supporting-text text-muted-foreground">
              <UntrustedText>{category}</UntrustedText>
            </h2>
          )}
          <ul>
            {entries
              .filter(({ challenge }) => challenge.category === category)
              .map(({ anchor, challenge }) => (
                <li key={anchor}>
                  <Link
                    to={{ search: "tab=preview", hash: anchor }}
                    replace
                    onClick={({ ctrlKey, metaKey, shiftKey }) => {
                      // Another tab or window opens, and this page stays where it is.
                      if (!ctrlKey && !metaKey && !shiftKey) showSection(anchor)
                    }}
                    className="wrap-anywhere block rounded-sm py-1 outline-none underline-offset-3 hover:underline focus-visible:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <UntrustedText>{challenge.name}</UntrustedText>
                  </Link>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}
