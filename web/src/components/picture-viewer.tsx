import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { XIcon } from "lucide-react"
import { type ReactNode, useCallback, useRef, useState } from "react"

import { FileName } from "@/components/file-name"
import { Button } from "@/components/ui/button"
import { DialogClose, DialogTitle } from "@/components/ui/dialog"
import { useZoomAndPan } from "@/hooks/use-zoom-and-pan"
import { useText } from "@/i18n/language"
import { shortcutKey } from "@/shortcut"

type Props = {
  src: string
  alt: string
  /** Stands under the picture. */
  name: string
  /** Stands by the name. */
  action?: ReactNode
  onClose: () => void
}

/** The picture alone over the page, as large as the window allows but at most its own size. */
export function PictureViewer({ src, alt, name, action, onClose }: Props) {
  const text = useText()
  const popup = useRef<HTMLDivElement | null>(null)
  const [hasFailed, setHasFailed] = useState(false)
  const { image, surface, style, handlers, pressKey } = useZoomAndPan(onClose)
  const setPopup = useCallback(
    (element: HTMLDivElement | null) => {
      popup.current = element
      return surface(element)
    },
    [surface]
  )
  return (
    <DialogPrimitive.Popup
      ref={setPopup}
      data-slot="dialog-content"
      initialFocus={popup}
      {...handlers}
      onKeyDown={(event) => {
        // The sidebar toggle leaves a handled key alone.
        if (shortcutKey(event) === "B") event.preventDefault()
        pressKey(event)
      }}
      className="fixed inset-0 z-100 flex touch-none flex-col items-center justify-center gap-2 overflow-hidden bg-background/70 px-4 py-14 text-sm text-foreground outline-none backdrop-blur-sm transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none"
    >
      {hasFailed ? (
        <p>{text.markdown.pictureFailed}</p>
      ) : (
        <img
          ref={image}
          src={src}
          alt={alt}
          // The browser's own dragging takes the pointer away from the pan.
          draggable={false}
          onError={() => setHasFailed(true)}
          style={style}
          // White keeps dark lines on a transparent picture readable.
          className="max-h-[calc(100dvh-11rem)] max-w-full shrink-0 select-none bg-white"
        />
      )}
      <div className="relative flex max-h-20 max-w-full flex-wrap items-baseline justify-center gap-x-4 overflow-auto rounded-md bg-background px-2 py-1 supporting-text">
        <DialogTitle className="min-w-0 font-normal leading-5 supporting-text">
          <FileName>{name}</FileName>
        </DialogTitle>
        {action}
      </div>
      <DialogClose
        render={
          <Button
            variant="outline"
            size="icon-lg"
            className="absolute top-2 right-2 border-input bg-background dark:bg-background"
            aria-label={text.close}
          />
        }
      >
        <XIcon />
      </DialogClose>
    </DialogPrimitive.Popup>
  )
}
