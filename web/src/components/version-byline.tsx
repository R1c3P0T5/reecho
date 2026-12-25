import { CheckIcon, CopyIcon } from "lucide-react"
import { type ReactNode, useRef } from "react"

import type { AttachmentVersion } from "@/api"
import { Byline } from "@/components/byline"
import { CopyStatus } from "@/components/copy-status"
import { Button } from "@/components/ui/button"
import { useCopy } from "@/hooks/use-copy"
import { formatSize } from "@/i18n/format-size"
import { useLanguage, useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  /** The name of the file, for the copy button. */
  name: string
  version: AttachmentVersion
  children?: ReactNode
}

/** Who uploaded a version, when and how large it is, with its SHA-256 to copy. */
export function VersionByline({ name, version, children }: Props) {
  const { language } = useLanguage()
  const text = useText().attachments
  const hash = useRef<HTMLElement>(null)
  const { copy, outcome } = useCopy(version.sha256, () => {
    if (hash.current) getSelection()?.selectAllChildren(hash.current)
  })
  return (
    <div>
      <Byline actor={version.actor} at={version.at} className="gap-x-2">
        <span className="tabular-nums">
          {formatSize(version.size, language)}
        </span>
        {children}
        <Button
          variant="ghost"
          size="sm"
          aria-label={text.copyHash(visibleText(name), version.version)}
          className="-mx-1 h-5 gap-1 px-1 font-normal max-md:-my-1.5 max-md:h-8"
          onClick={copy}
        >
          {outcome === "copied" ? <CheckIcon /> : <CopyIcon />}
          SHA-256
        </Button>
      </Byline>
      {/* Out of sight until copying fails: an element that is not rendered cannot be selected. */}
      <code
        ref={hash}
        className={
          outcome === "copyFailed"
            ? "wrap-anywhere mt-1 block font-mono text-[13px]"
            : "sr-only"
        }
      >
        {version.sha256}
      </code>
      <CopyStatus outcome={outcome} whenFailed={text.hashNotCopied} />
    </div>
  )
}
