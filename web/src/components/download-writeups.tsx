import { cn } from "cn"
import { DownloadIcon } from "lucide-react"

import { writeupArchiveAddress } from "@/api"
import { buttonVariants } from "@/components/ui/button"
import { useText } from "@/i18n/language"

/** The server makes the browser save the zip. */
export function DownloadWriteups({ competitionId }: { competitionId: string }) {
  const text = useText().writeup.list
  return (
    <a
      href={writeupArchiveAddress(competitionId)}
      // Keeps the page where it is when the server answers with an error.
      download
      className={cn(
        buttonVariants({ variant: "outline" }),
        "border-input max-md:min-h-10"
      )}
    >
      <DownloadIcon data-icon="inline-start" />
      {text.download}
    </a>
  )
}
