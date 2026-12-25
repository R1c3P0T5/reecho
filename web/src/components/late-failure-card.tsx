import { cn } from "cn"
import { Link } from "react-router"

import { NoticeCard, type NoticeProps } from "@/components/notice-card"
import { Button, buttonVariants } from "@/components/ui/button"
import { UntrustedText } from "@/components/untrusted-text"
import type { EnteredInput, LateChange } from "@/hooks/use-late-failure"
import { describeFailure } from "@/i18n/describe-failure"
import { useText } from "@/i18n/language"

type Props = Omit<NoticeProps, "children"> & {
  change: LateChange
  onShowInput: (input: EnteredInput, button: HTMLElement) => void
}

export function LateFailureCard({ change, onShowInput, ...notice }: Props) {
  const text = useText()
  const { item, failure, aboutInput, input, page } = change
  const about = aboutInput?.(text)
  const reason =
    failure.code === "version_conflict"
      ? text.notSavedAfterChange
      : describeFailure(failure, text)
  return (
    <NoticeCard {...notice}>
      <p className="font-medium">
        <UntrustedText>{item.name}</UntrustedText>
      </p>
      <p>{about ? text.sentences(reason, about) : reason}</p>
      {input && input(text).length > 0 && (
        <Button
          variant="outline"
          size="sm"
          className="mt-2 border-input"
          onClick={({ currentTarget }) => onShowInput(input, currentTarget)}
        >
          {text.showInput}
        </Button>
      )}
      {page && (
        <Link
          to={page.path}
          // Opens the form, also when the page is already shown.
          state={{ isWriting: true }}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "mt-2 border-input"
          )}
        >
          {page.label(text)}
        </Link>
      )}
    </NoticeCard>
  )
}
