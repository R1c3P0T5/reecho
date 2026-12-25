import type { BoardCompetition } from "@/api"
import { competitionPath } from "@/competition-path"
import { ButtonLink } from "@/components/button-link"
import { useText } from "@/i18n/language"

type Props = { competition: BoardCompetition; isCaptain: boolean }

export function NoCTFd({ competition, isCaptain }: Props) {
  const text = useText().ctfd.none
  return (
    <div className="flex max-w-message flex-col items-start gap-4">
      <div className="flex flex-col gap-2 text-pretty">
        <p className="font-medium">{text.title}</p>
        <p className="text-muted-foreground">
          {text.benefit} {!isCaptain && text.askCaptain}
        </p>
      </div>
      {isCaptain && (
        <ButtonLink to={competitionPath(competition, "connection/edit")}>
          {text.connect}
        </ButtonLink>
      )}
    </div>
  )
}
