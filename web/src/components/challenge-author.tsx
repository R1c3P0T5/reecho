import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

export function ChallengeAuthor({ author }: { author: string }) {
  const text = useText()
  return (
    <dl className="flex min-w-0 gap-1">
      <dt className="shrink-0">{text.author}</dt>
      <dd className="min-w-0 wrap-anywhere">
        <UntrustedText>{author}</UntrustedText>
      </dd>
    </dl>
  )
}
