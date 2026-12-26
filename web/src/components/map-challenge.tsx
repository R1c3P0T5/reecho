import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"
import { filesShown } from "@/map-drawing"

type Props = { connection: string; files: string[] }

/** Where every line starts: the challenge with its connection and the files from the organizers. */
export function MapChallenge({ connection, files }: Props) {
  const text = useText()
  return (
    <div className="flex size-full flex-col justify-center overflow-hidden rounded-md border border-input bg-card px-2">
      <p className="truncate font-medium supporting-text leading-5">
        {text.findingMap.challenge}
      </p>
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
    </div>
  )
}
