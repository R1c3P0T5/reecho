import { type ReactNode, useState } from "react"

import { PictureViewer } from "@/components/picture-viewer"
import { type ImageSize, StoredImage } from "@/components/stored-image"
import { Dialog, DialogPortal, DialogTrigger } from "@/components/ui/dialog"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  src: string
  /** Heads the viewer. */
  name: string
  size: ImageSize
  alt: string
  maxHeight: string
  fallback?: ReactNode
  /** Stands by the name in the viewer. */
  action?: ReactNode
}

/** Opens over the window on request, because a screenshot is often wider than the text. */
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
  const [isOpen, setIsOpen] = useState(false)
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger
        aria-label={text.markdown.enlarge(alt || visibleText(name))}
        className="inline-block max-w-full cursor-zoom-in rounded-sm align-top outline-none ring-1 ring-foreground/10 focus-visible:ring-2 focus-visible:ring-ring print:block print:break-inside-avoid print:ring-0"
        style={{
          width: `min(100%, ${size.width}px, ${maxHeight} * ${size.width / size.height})`,
        }}
      >
        <StoredImage
          key={src}
          src={src}
          size={size}
          alt={alt}
          width="100%"
          fallback={fallback}
        />
      </DialogTrigger>
      <DialogPortal>
        <PictureViewer
          src={src}
          alt={alt || visibleText(name)}
          name={name}
          action={action}
          onClose={() => setIsOpen(false)}
        />
      </DialogPortal>
    </Dialog>
  )
}
