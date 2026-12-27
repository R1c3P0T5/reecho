import { UploadIcon } from "lucide-react"
import { useId, useRef, useState } from "react"

import { maxPictureBytes } from "@/api"
import { ChosenPicture } from "@/components/chosen-picture"
import { PictureAvatar } from "@/components/picture-avatar"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"
import { preparePicture } from "@/prepare-picture"

/** A file replaces the picture, null removes it, undefined leaves it. */
export type PictureChoice = File | null | undefined

type Props = {
  userId: string
  name: string
  /** As the server has it. */
  saved: string | null
  choice: PictureChoice
  onChoose: (choice: PictureChoice) => void
}

export function PictureField({ userId, name, saved, choice, onChoose }: Props) {
  const text = useText()
  const input = useRef<HTMLInputElement>(null)
  const chooseButton = useRef<HTMLButtonElement>(null)
  const [isTooLarge, setIsTooLarge] = useState(false)
  const labelId = useId()
  const errorId = useId()
  const hasPicture = choice === undefined ? saved !== null : choice !== null

  async function choose(file: File | undefined) {
    if (!file) return
    const prepared = await preparePicture(file)
    const tooLarge = prepared.size > maxPictureBytes
    setIsTooLarge(tooLarge)
    if (!tooLarge) onChoose(prepared)
  }

  function remove() {
    chooseButton.current?.focus()
    setIsTooLarge(false)
    onChoose(saved ? null : undefined)
  }

  return (
    <fieldset aria-labelledby={labelId} className="flex min-w-0 flex-col gap-2">
      <span id={labelId} className="font-medium leading-none">
        {text.profile.picture}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {choice ? (
          <ChosenPicture
            // A new canvas for every file.
            key={`${choice.name} ${choice.size} ${choice.lastModified}`}
            userId={userId}
            file={choice}
            className="mr-2 size-16"
          />
        ) : (
          <PictureAvatar
            userId={userId}
            name={name}
            picture={choice === null ? null : saved}
            className="mr-2 size-16 text-2xl"
          />
        )}
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/gif"
          hidden
          onChange={({ target }) => {
            choose(target.files?.[0])
            // Else choosing the same file again changes nothing.
            target.value = ""
          }}
        />
        <Button
          ref={chooseButton}
          variant="secondary"
          aria-describedby={isTooLarge ? errorId : undefined}
          onClick={() => input.current?.click()}
        >
          <UploadIcon data-icon="inline-start" />
          {hasPicture ? text.profile.replacePicture : text.profile.upload}
        </Button>
        {hasPicture && (
          <Button variant="ghost" onClick={remove}>
            {text.profile.removePicture}
          </Button>
        )}
      </div>
      {isTooLarge && (
        <p id={errorId} role="alert" className="text-destructive">
          {text.errors.picture_too_large}
        </p>
      )}
    </fieldset>
  )
}
