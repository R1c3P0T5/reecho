import { UploadIcon } from "lucide-react"
import { type Ref, useRef } from "react"

import { Button } from "@/components/ui/button"
import type { PickedFile } from "@/uploads"

type Props = {
  ref: Ref<HTMLButtonElement>
  label: string
  /** Tells where the files go, which the section around the button shows. */
  name: string
  size?: "sm" | "default"
  onFiles: (files: PickedFile[]) => void
}

/** Opens the file chooser of the browser, whose own field stays hidden. */
export function UploadButton({ ref, label, name, size, onFiles }: Props) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        onChange={({ target }) => {
          onFiles([...(target.files ?? [])].map((file) => ({ file })))
          // Else choosing the same file again changes nothing.
          target.value = ""
        }}
      />
      <Button
        ref={ref}
        variant="outline"
        size={size}
        aria-label={name}
        className="border-input"
        onClick={() => input.current?.click()}
      >
        <UploadIcon data-icon="inline-start" />
        {label}
      </Button>
    </>
  )
}
