import { CopyButton } from "@/components/copy-button"
import { CopyStatus } from "@/components/copy-status"
import { useCopyableCode } from "@/hooks/use-copyable-code"
import { useText } from "@/i18n/language"

/** The Discord user name of a member, to copy. */
export function DiscordName({ name }: { name: string }) {
  const text = useText()
  const { codeElement, copy, outcome } = useCopyableCode(name)
  return (
    <div className="min-w-0 max-w-full">
      <p className="flex items-center gap-1.5">
        <span className="text-muted-foreground">Discord</span>
        <span ref={codeElement} className="wrap-anywhere min-w-0 font-medium">
          {name}
        </span>
        <CopyButton
          size="icon-sm"
          label={text.profile.copyDiscord}
          outcome={outcome}
          onCopy={copy}
          className="-my-1 text-muted-foreground max-md:size-10 max-md:-my-2"
        />
      </p>
      <CopyStatus outcome={outcome} whenFailed={text.textNotCopied} />
    </div>
  )
}
