import type { ReactNode } from "react"

import type { AttachmentVersion } from "@/api"
import { AttachmentImage } from "@/components/attachment-image"
import { FileName } from "@/components/file-name"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  file: { id: string; name: string; version: number }
  size: NonNullable<AttachmentVersion["image"]>
  alt: string
  maxHeight: string
  fallback?: ReactNode
}

/** Shows its own size on request, because a screenshot is often wider than the text. */
export function EnlargeableImage({
  file: { id, name, version },
  size,
  alt,
  maxHeight,
  fallback,
}: Props) {
  const text = useText()
  const image = { attachmentId: id, version, size, alt, fallback }
  return (
    <Dialog>
      <DialogTrigger
        aria-label={text.markdown.enlarge(alt || visibleText(name))}
        className="inline-block max-w-full cursor-zoom-in rounded-sm align-top outline-none ring-1 ring-foreground/10 focus-visible:ring-2 focus-visible:ring-ring"
        style={{
          width: `min(100%, ${size.width}px, ${maxHeight} * ${size.width / size.height})`,
        }}
      >
        <AttachmentImage key={version} {...image} width="100%" />
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] w-max grid-rows-[auto_minmax(0,1fr)] sm:max-w-[calc(100%-2rem)]"
      >
        <div className="flex items-center justify-between gap-4">
          <DialogTitle className="min-w-0 leading-5">
            <FileName>{name}</FileName>
          </DialogTitle>
          <DialogClose
            render={<Button variant="outline" className="border-input" />}
          >
            {text.close}
          </DialogClose>
        </div>
        <div
          // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls it
          tabIndex={0}
          className="min-w-0 overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <AttachmentImage {...image} width="auto" />
        </div>
      </DialogContent>
    </Dialog>
  )
}
