import { Field } from "@base-ui/react/field"
import { cn } from "cn"
import type { Token } from "marked"
import {
  type KeyboardEvent,
  type ReactNode,
  useContext,
  useImperativeHandle,
  useRef,
  useState,
} from "react"
import { Markdown, type MarkdownVariant } from "@/components/markdown"
import { MarkdownToolbar } from "@/components/markdown-toolbar"
import { MemberCompletionList } from "@/components/member-completion-list"
import { ReferenceCompletionList } from "@/components/reference-completion-list"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useBoardChallenges } from "@/hooks/use-board-challenges"
import { fieldCompletion } from "@/hooks/use-completion"
import { EditTarget } from "@/hooks/use-edit-target"
import { useMentionCompletion } from "@/hooks/use-mention-completion"
import { useReferenceCompletion } from "@/hooks/use-reference-completion"
import { useText } from "@/i18n/language"
import { kerningFor } from "@/kerning"
import { insertLink, type MakeEdit, toggleBold } from "@/markdown-edits"
import { shortcutKey } from "@/shortcut"
import { submitOnShortcut } from "@/submit-shortcut"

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
  /** What the text is written from, for a tab of its own. */
  reference?: ReactNode
}

const panelStyles =
  "max-h-[50dvh] min-h-32 overflow-y-auto rounded-lg border px-2.5 py-2 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"

/** insertText takes seconds for hundreds of lines in Chromium, so those go in as HTML. */
function typeOverSelection(text: string) {
  if (text.includes("\n")) {
    const lines = text.replace(/&/g, "&amp;").replace(/</g, "&lt;")
    // insertHTML drops one line break at the end.
    const html =
      lines.replace(/\n/g, "<br>") + (text.endsWith("\n") ? "<br>" : "")
    if (document.execCommand("insertHTML", false, html)) return
  }
  document.execCommand("insertText", false, text)
}

/** The control of a form field. */
export function MarkdownEditor({
  value,
  onChange,
  required,
  headingsBelow,
  variant,
  parse,
  reference,
}: Props) {
  const text = useText().editor
  const textarea = useRef<HTMLTextAreaElement>(null)
  const [tab, setTab] = useState<"edit" | "preview" | "reference">("edit")
  if (tab === "reference" && !reference) setTab("edit")
  const isEditing = tab === "edit"
  /** A new editor has its caret at the start, where nobody put it. */
  const hasPlacedCaret = useRef(false)
  const mentions = useMentionCompletion(textarea, value)
  const references = useReferenceCompletion(
    textarea,
    value,
    useBoardChallenges()
  )
  const completion = fieldCompletion([mentions, references])

  function applyEdit(makeEdit: MakeEdit) {
    hasPlacedCaret.current = true
    const element = textarea.current
    // While the form is being sent, it takes no text.
    if (!element || element.matches(":disabled")) return
    const edit = makeEdit(
      element.value,
      element.selectionStart,
      element.selectionEnd
    )
    element.focus()
    element.setSelectionRange(edit.start, edit.end)
    // Setting the value would clear the undo steps of the browser.
    if (edit.replacement) {
      typeOverSelection(edit.replacement)
    } else if (edit.start < edit.end) {
      document.execCommand("delete")
    }
    element.setSelectionRange(edit.selectionStart, edit.selectionEnd)
  }

  useImperativeHandle(useContext(EditTarget), () => (makeEdit: MakeEdit) => {
    const element = textarea.current
    if (!hasPlacedCaret.current && element) {
      element.selectionStart = element.value.length
    }
    applyEdit(makeEdit)
  })

  function pressKey(event: KeyboardEvent<HTMLInputElement>) {
    hasPlacedCaret.current = true
    if (completion.pressKey(event)) return
    submitOnShortcut(event)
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
          {reference && (
            <TabsTrigger value="reference" className="flex-none px-2.5">
              {text.reference}
            </TabsTrigger>
          )}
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
          onKeyDown={pressKey}
          {...completion.props}
          onPointerDown={() => {
            hasPlacedCaret.current = true
          }}
          onFocus={() => setTab("edit")}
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
        <MemberCompletionList completion={mentions} />
        <ReferenceCompletionList completion={references} />
      </TabsContent>
      <TabsContent value="preview" className={panelStyles}>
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
      {reference && (
        <TabsContent
          value="reference"
          className={cn(panelStyles, "max-h-[70dvh]")}
        >
          {reference}
        </TabsContent>
      )}
    </Tabs>
  )
}
