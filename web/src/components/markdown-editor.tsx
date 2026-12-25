import { Field } from "@base-ui/react/field"
import { cn } from "cn"
import type { Token } from "marked"
import { type KeyboardEvent, useRef, useState } from "react"
import { CompletionList } from "@/components/completion-list"
import { Markdown, type MarkdownVariant } from "@/components/markdown"
import { MarkdownToolbar } from "@/components/markdown-toolbar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useMentionCompletion } from "@/hooks/use-mention-completion"
import { useText } from "@/i18n/language"
import { kerningFor } from "@/kerning"
import { insertLink, type MakeEdit, toggleBold } from "@/markdown-edits"
import { shortcutKey } from "@/shortcut"

type Props = {
  value: string
  onChange: (value: string) => void
  required: boolean
  /** The level of the heading that the text belongs to. */
  headingsBelow: number
  /** How the preview shows the text. */
  variant?: MarkdownVariant
  /** How the preview reads the text. */
  parse?: (text: string) => Token[]
}

/** The control of a form field. */
export function MarkdownEditor({
  value,
  onChange,
  required,
  headingsBelow,
  variant,
  parse,
}: Props) {
  const text = useText().editor
  const textarea = useRef<HTMLTextAreaElement>(null)
  const [tab, setTab] = useState<"edit" | "preview">("edit")
  const isEditing = tab === "edit"
  const mentions = useMentionCompletion(textarea, value)
  const isOffering = mentions.found.length > 0

  function applyEdit(makeEdit: MakeEdit) {
    const element = textarea.current
    if (!element) return
    const edit = makeEdit(
      element.value,
      element.selectionStart,
      element.selectionEnd
    )
    element.focus()
    element.setSelectionRange(edit.start, edit.end)
    // Setting the value would clear the undo steps of the browser.
    if (edit.replacement) {
      document.execCommand("insertText", false, edit.replacement)
    } else {
      document.execCommand("delete")
    }
    element.setSelectionRange(edit.selectionStart, edit.selectionEnd)
  }

  function pressShortcut(event: KeyboardEvent) {
    if (mentions.pressKey(event)) return
    const key = shortcutKey(event)
    if (key !== "B" && key !== "K") return
    event.preventDefault()
    applyEdit(key === "B" ? toggleBold : insertLink)
  }

  return (
    <Tabs value={tab} onValueChange={setTab}>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <TabsList className="group-data-horizontal/tabs:h-auto">
          <TabsTrigger value="edit" className="flex-none px-2.5">
            {text.edit}
          </TabsTrigger>
          <TabsTrigger value="preview" className="flex-none px-2.5">
            {text.preview}
          </TabsTrigger>
        </TabsList>
        {isEditing && <MarkdownToolbar onEdit={applyEdit} />}
      </div>
      {/* Stays in the form, which reads the text and focuses it on an error. */}
      <TabsContent
        value="edit"
        keepMounted
        hidden={false}
        inert={false}
        tabIndex={-1}
        aria-hidden={!isEditing}
        className={cn(!isEditing && "sr-only")}
      >
        <Field.Control
          ref={textarea}
          value={value}
          onValueChange={onChange}
          onKeyDown={pressShortcut}
          onInput={mentions.type}
          onSelect={mentions.track}
          onBlur={mentions.leave}
          onScroll={mentions.scroll}
          onFocus={() => setTab("edit")}
          aria-autocomplete={isOffering ? "list" : undefined}
          aria-controls={isOffering ? mentions.listId : undefined}
          aria-activedescendant={
            isOffering
              ? `${mentions.listId}-${mentions.activeIndex}`
              : undefined
          }
          tabIndex={isEditing ? 0 : -1}
          aria-required={required}
          render={
            <Textarea
              className={cn(
                "max-h-[50dvh] min-h-32 resize-none leading-[1.65]",
                kerningFor(value)
              )}
            />
          }
        />
        <CompletionList
          completion={mentions}
          label={text.members}
          announcement={text.membersFound(mentions.found.length)}
        />
      </TabsContent>
      <TabsContent
        value="preview"
        className="max-h-[50dvh] min-h-32 overflow-y-auto rounded-lg border px-2.5 py-2 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {value.trim() ? (
          <Markdown
            variant={variant}
            parse={parse}
            headingsBelow={headingsBelow}
          >
            {value}
          </Markdown>
        ) : (
          <p className="text-muted-foreground">{text.empty}</p>
        )}
      </TabsContent>
    </Tabs>
  )
}
