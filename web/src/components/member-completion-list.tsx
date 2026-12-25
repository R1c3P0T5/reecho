import { CompletionOption } from "@/components/completion-option"
import { CompletionPopup } from "@/components/completion-popup"
import { MemberAvatar } from "@/components/member-avatar"
import { UntrustedText } from "@/components/untrusted-text"
import type { Completion } from "@/hooks/use-completion"
import { useMemberNames } from "@/hooks/use-member-names"
import { useText } from "@/i18n/language"

export function MemberCompletionList({
  completion,
}: {
  completion: Completion<string>
}) {
  const text = useText().editor
  const { listId, anchor, found, activeIndex, setActive, choose } = completion
  // Account names are unique.
  const ids = new Map(Array.from(useMemberNames(), ([id, name]) => [name, id]))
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
          className="wrap-anywhere flex items-center gap-1.5"
        >
          <MemberAvatar userId={ids.get(name) ?? name} name={name} />
          <UntrustedText>{name}</UntrustedText>
        </CompletionOption>
      ))}
    </CompletionPopup>
  )
}
