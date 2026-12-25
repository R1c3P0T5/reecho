import { cn } from "cn"
import { PuzzleIcon } from "lucide-react"

import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"
import { filesShown, type MapLevel } from "@/map-drawing"

type Props = { connection: string; files: string[]; level: MapLevel }

/** Where every line starts: the challenge with its connection and the files from the organizers. */
export function MapChallenge({ connection, files, level }: Props) {
  const text = useText()
  return (
    <div
      className={cn(
        "flex size-full flex-col justify-center overflow-hidden rounded-md border border-input bg-card px-2",
        level === "number" && "items-center"
      )}
    >
      {level === "number" ? (
        <>
          <PuzzleIcon className="size-4" aria-hidden="true" />
          <span className="sr-only">{text.findingMap.challenge}</span>
        </>
      ) : (
        <p className="truncate font-medium supporting-text leading-5">
          {text.findingMap.challenge}
        </p>
      )}
      {level === "card" && (
        <ul className="font-mono text-muted-foreground text-xs leading-5">
          {connection && (
            <li className="truncate">
              <UntrustedText>{connection}</UntrustedText>
            </li>
          )}
          {files.slice(0, filesShown).map((name) => (
            <li key={name} className="truncate">
              <UntrustedText>{name}</UntrustedText>
            </li>
          ))}
          {files.length > filesShown && (
            <li className="font-sans">
              {text.findingMap.moreFiles(files.length - filesShown)}
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
