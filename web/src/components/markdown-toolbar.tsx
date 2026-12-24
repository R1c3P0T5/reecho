import { Toolbar } from "@base-ui/react/toolbar"
import {
  BoldIcon,
  CodeIcon,
  LinkIcon,
  ListIcon,
  type LucideIcon,
  SquareCodeIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useText } from "@/i18n/language"
import {
  insertCodeBlock,
  insertLink,
  type MakeEdit,
  toggleBold,
  toggleCode,
  toggleList,
} from "@/markdown-edits"
import { shortcutName } from "@/shortcut"

type ToolProps = {
  Icon: LucideIcon
  label: string
  shortcut?: string
  onUse: () => void
}

function Tool({ Icon, label, shortcut, onUse }: ToolProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Toolbar.Button
            render={<Button variant="ghost" size="icon-sm" />}
            aria-label={label}
            // The text keeps the focus, and a phone its keyboard.
            onMouseDown={(event) => event.preventDefault()}
            onClick={onUse}
          />
        }
      >
        <Icon />
      </TooltipTrigger>
      <TooltipContent>
        {label}
        {shortcut && <span>{shortcutName(shortcut)}</span>}
      </TooltipContent>
    </Tooltip>
  )
}

export function MarkdownToolbar({
  onEdit,
}: {
  onEdit: (edit: MakeEdit) => void
}) {
  const text = useText().editor
  return (
    <Toolbar.Root aria-label={text.formatting} className="flex">
      <Tool
        Icon={BoldIcon}
        label={text.bold}
        shortcut="B"
        onUse={() => onEdit(toggleBold)}
      />
      <Tool
        Icon={CodeIcon}
        label={text.code}
        onUse={() => onEdit(toggleCode)}
      />
      <Tool
        Icon={SquareCodeIcon}
        label={text.codeBlock}
        onUse={() => onEdit(insertCodeBlock)}
      />
      <Tool
        Icon={LinkIcon}
        label={text.link}
        shortcut="K"
        onUse={() => onEdit(insertLink)}
      />
      <Tool
        Icon={ListIcon}
        label={text.list}
        onUse={() => onEdit(toggleList)}
      />
    </Toolbar.Root>
  )
}
