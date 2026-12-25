import type { ReactNode } from "react"

import { FileName } from "@/components/file-name"
import { type ImageSize, StoredImage } from "@/components/stored-image"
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
  src: string
  /** Heads the dialog. */
  name: string
  size: ImageSize
  alt: string
  maxHeight: string
  fallback?: ReactNode
  /** Stands by the close button of the dialog. */
  action?: ReactNode
}

/** Shows its own size on request, because a screenshot is often wider than the text. */
export function EnlargeableImage({
  src,
  name,
  size,
  alt,
  maxHeight,
  fallback,
  action,
}: Props) {
  const text = useText()
  const image = { src, size, alt, fallback }
  return (
    <Dialog>
      <DialogTrigger
        aria-label={text.markdown.enlarge(alt || visibleText(name))}
        className="inline-block max-w-full cursor-zoom-in rounded-sm align-top outline-none ring-1 ring-foreground/10 focus-visible:ring-2 focus-visible:ring-ring"
        style={{
          width: `min(100%, ${size.width}px, ${maxHeight} * ${size.width / size.height})`,
        }}
      >
        <StoredImage key={src} {...image} width="100%" />
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] w-max grid-rows-[auto_minmax(0,1fr)] sm:max-w-[calc(100%-2rem)]"
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <DialogTitle className="min-w-0 flex-1 basis-40 leading-5">
            <FileName>{name}</FileName>
          </DialogTitle>
          <div className="ml-auto flex shrink-0 items-center gap-4">
            {action}
            <DialogClose
              render={<Button variant="outline" className="border-input" />}
            >
              {text.close}
            </DialogClose>
          </div>
        </div>
        <div
          // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls it
          tabIndex={0}
          className="min-w-0 overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <StoredImage {...image} width="auto" />
        </div>
      </DialogContent>
    </Dialog>
  )
}
