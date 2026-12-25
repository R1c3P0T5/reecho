import { CopyField } from "@/components/copy-field"
import { McpConfiguration } from "@/components/mcp-configuration"
import { Button } from "@/components/ui/button"
import { DialogClose, DialogDescription } from "@/components/ui/dialog"
import { useText } from "@/i18n/language"

export function CreatedToken({ token }: { token: string }) {
  const text = useText()
  return (
    <div className="flex flex-col gap-4">
      <DialogDescription className="text-pretty">
        {text.tokenCreated.detail}
      </DialogDescription>
      <CopyField label={text.tokenCreated.token} value={token} />
      <McpConfiguration token={token} />
      <DialogClose render={<Button size="lg" className="self-end" />}>
        {text.done}
      </DialogClose>
    </div>
  )
}
