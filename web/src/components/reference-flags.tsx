import type { FullChallenge } from "@/api"
import { FlagStatusLabel } from "@/components/flag-status-label"
import { FlagText } from "@/components/flag-text"
import { InsertButton } from "@/components/insert-button"
import { RefreshFailure } from "@/components/refresh-failure"
import { TitledSection } from "@/components/titled-section"
import { flagsByRelevance } from "@/flags"
import { useFlagTexts } from "@/hooks/use-flag-texts"
import { useText } from "@/i18n/language"
import { inlineCode, insertInline } from "@/markdown-edits"

const mostShown = 3

/** The flags that can be right, the accepted ones first. */
export function ReferenceFlags({ challenge }: { challenge: FullChallenge }) {
  const text = useText()
  const { id, flags } = challenge
  const { texts, failure, retry } = useFlagTexts(id, flags)
  const shown = flagsByRelevance(flags)
    .filter(({ status }) => status !== "rejected")
    .slice(0, mostShown)
  if (shown.length === 0) return null
  return (
    <TitledSection title={text.flags}>
      {failure && <RefreshFailure failure={failure} onRetry={retry} />}
      <ul className="divide-y">
        {shown.map(({ id, status }) => {
          const flagText = texts.get(id)
          return (
            <li key={id} className="flex flex-col gap-1 py-2">
              {flagText === undefined ? "…" : <FlagText>{flagText}</FlagText>}
              <div className="flex items-center justify-between gap-2">
                <FlagStatusLabel status={status} />
                {flagText !== undefined && (
                  <InsertButton
                    name={text.flag}
                    edit={insertInline(inlineCode(flagText))}
                  />
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </TitledSection>
  )
}
