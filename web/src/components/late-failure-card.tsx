import { NoticeCard, type NoticeProps } from "@/components/notice-card"
import { UntrustedText } from "@/components/untrusted-text"
import type { LateChange } from "@/hooks/use-late-failure"
import { describeFailure } from "@/i18n/describe-failure"
import { useText } from "@/i18n/language"

type Props = Omit<NoticeProps, "children"> & { change: LateChange }

export function LateFailureCard({ change, ...notice }: Props) {
  const text = useText()
  const { item, failure } = change
  const reason =
    failure.code === "version_conflict"
      ? text.notSavedAfterChange
      : describeFailure(failure, text)
  return (
    <NoticeCard {...notice}>
      <p className="font-medium">
        <UntrustedText>{item.name}</UntrustedText>
      </p>
      <p>{reason}</p>
    </NoticeCard>
  )
}
