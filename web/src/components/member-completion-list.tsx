import { CompletionOption } from "@/components/completion-option"
import { CompletionPopup } from "@/components/completion-popup"
import { UntrustedText } from "@/components/untrusted-text"
import type { Completion } from "@/hooks/use-completion"
import { useText } from "@/i18n/language"

export function MemberCompletionList({
  completion,
}: {
  completion: Completion<string>
}) {
  const text = useText().editor
  const { listId, anchor, found, activeIndex, setActive, choose } = completion
  return (
    <CompletionPopup
      listId={listId}
      anchor={anchor}
      open={found.length > 0}
      label={text.members}
      announcement={text.membersFound(found.length)}
      className="max-h-[min(15rem,var(--available-height))] w-56"
    >
      {found.map((name, index) => (
        <CompletionOption
          key={name}
          id={`${listId}-${index}`}
          isActive={index === activeIndex}
          onPoint={() => setActive(index)}
          onChoose={() => choose(name)}
          className="wrap-anywhere"
        >
          <UntrustedText>{name}</UntrustedText>
        </CompletionOption>
      ))}
    </CompletionPopup>
  )
}
