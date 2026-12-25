import { cn } from "cn"
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"

import { DiscardQuestion } from "@/components/discard-question"
import { DialogLock, useDialogLock } from "@/hooks/use-dialog-lock"
import { FormFrameContext } from "@/hooks/use-form-frame"
import { useLeaveCheck } from "@/hooks/use-leave-check"
import { useStableCallback } from "@/hooks/use-stable-callback"
import { nothingUnsaved, UnsavedInputContext } from "@/hooks/use-unsaved-input"
import { isComposing } from "@/shortcut"

const firstField =
  'form :is(input, textarea, button):not([type="hidden"], [type="file"], [hidden], [tabindex="-1"])'

type Props = {
  /** Names the block for assistive technology. */
  label: string
  onClose: () => void
  /** Where the focus returns, if what opened the form is gone. */
  elementToFocus?: () => HTMLElement | null | undefined
  className?: string
  children: ReactNode
}

/** A block that turns into a form where it is. It asks before unsaved input is lost. */
export function InPlaceForm({
  label,
  onClose,
  elementToFocus,
  className,
  children,
}: Props) {
  const block = useRef<HTMLDivElement>(null)
  const hasUnsavedInput = useRef(nothingUnsaved)
  const [isAsking, setIsAsking] = useState(false)
  const [opener] = useState(() => document.activeElement as HTMLElement | null)
  const { lock, changeOpen } = useDialogLock(() => {
    if (hasUnsavedInput.current()) setIsAsking(true)
    else onClose()
  })
  const cancel = () => changeOpen(false)

  useLeaveCheck({
    subject: "input",
    isHeld: (staysOnPath) => !staysOnPath && hasUnsavedInput.current(),
    holdsTab: true,
  })

  useEffect(() => {
    const form = block.current as HTMLDivElement
    form.querySelector<HTMLElement>(firstField)?.focus()
    // A taller form would push what is above it out of the window.
    if (form.offsetHeight < window.innerHeight)
      form.scrollIntoView({ block: "nearest" })
  }, [])

  const returnFocus = useStableCallback((form: HTMLElement) => {
    const active = document.activeElement
    // The user has gone on to something else.
    const isElsewhere =
      active &&
      active !== document.body &&
      !form.contains(active) &&
      // Its own question about the input.
      !active.closest('[role="alertdialog"]')
    if (isElsewhere) return
    requestAnimationFrame(() => {
      if (form.isConnected) return
      const isUsable = opener?.isConnected && opener !== document.body
      const target = isUsable ? opener : elementToFocus?.()
      target?.focus()
    })
  })
  // The layout effect runs while the form still holds the focus.
  useLayoutEffect(() => {
    const form = block.current as HTMLDivElement
    return () => returnFocus(form)
  }, [returnFocus])

  function cancelOnEscape(event: KeyboardEvent) {
    // An input method takes Escape to drop what it composes.
    if (event.key !== "Escape" || isComposing(event) || event.defaultPrevented)
      return
    event.stopPropagation()
    cancel()
  }

  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would take the name of a group of fields
    <div
      ref={block}
      role="group"
      aria-label={label}
      onKeyDown={cancelOnEscape}
      className={cn(
        "flex min-w-0 flex-col gap-4 rounded-lg border p-4 text-foreground",
        className
      )}
    >
      <DialogLock value={lock}>
        <UnsavedInputContext value={hasUnsavedInput}>
          <FormFrameContext value={{ cancel, isInPlace: true }}>
            {children}
          </FormFrameContext>
        </UnsavedInputContext>
      </DialogLock>
      <DiscardQuestion
        open={isAsking}
        onKeep={() => setIsAsking(false)}
        onDiscard={() => {
          setIsAsking(false)
          hasUnsavedInput.current.discard?.()
          onClose()
        }}
      />
    </div>
  )
}
