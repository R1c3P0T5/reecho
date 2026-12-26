import { cn } from "cn"
import { DownloadIcon } from "lucide-react"
import { useContext } from "react"

import { attachmentAddress } from "@/api"
import { DeletedChallenge } from "@/components/challenge-fieldset"
import { buttonVariants } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = { attachmentId: string; name: string; version: number }

/** The server makes the browser save the file, never show it. */
export function DownloadLink({ attachmentId, name, version }: Props) {
  const text = useText().attachments
  // The content goes away with the challenge.
  if (useContext(DeletedChallenge)) return null
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <a
            href={attachmentAddress(attachmentId, version)}
            // Keeps the page where it is when the server answers with an error.
            download
            aria-label={text.downloadNamed(visibleText(name), version)}
            className={cn(
              buttonVariants({ variant: "ghost", size: "icon-sm" }),
              "-my-0.5 text-muted-foreground max-md:size-10"
            )}
          />
        }
      >
        <DownloadIcon />
      </TooltipTrigger>
      <TooltipContent>{text.download}</TooltipContent>
    </Tooltip>
  )
}
