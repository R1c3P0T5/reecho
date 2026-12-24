import type { CTFdSource } from "@/api"
import { editCompetitionCTFdPath } from "@/competition-path"
import { ButtonLink } from "@/components/button-link"
import { OutsideLink } from "@/components/outside-link"
import { RemoveCTFd } from "@/components/remove-ctfd"
import { TitledSection } from "@/components/titled-section"
import { UntrustedText } from "@/components/untrusted-text"
import { connectionHeadingId } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"
import { webAddress } from "@/web-address"

type Props = {
  source: CTFdSource
  competitionId: string
  isCaptain: boolean
  /** False while the server cannot store a credential. */
  canChange: boolean
  onRemoved: () => Promise<void>
}

/** The account on CTFd that Reecho reads as. */
export function CTFdAccount({
  source,
  competitionId,
  isCaptain,
  canChange,
  onRemoved,
}: Props) {
  const text = useText().ctfd
  const { url, account, credential_kind, interval_minutes, opened_challenges } =
    source
  const address = webAddress(url)
  return (
    <TitledSection title={text.connection} headingId={connectionHeadingId}>
      <div className="flex flex-col gap-4 pt-4">
        <dl className="wrap-anywhere grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1">
          <dt className="text-muted-foreground">{text.address}</dt>
          <dd>
            {address ? (
              <OutsideLink url={address}>
                <UntrustedText>{url}</UntrustedText>
              </OutsideLink>
            ) : (
              <UntrustedText>{url}</UntrustedText>
            )}
          </dd>
          <dt className="text-muted-foreground">{text.account}</dt>
          <dd>
            <UntrustedText>{account}</UntrustedText>
          </dd>
          <dt className="text-muted-foreground">{text.credential}</dt>
          <dd>{text.credentials[credential_kind]}</dd>
          <dt className="text-muted-foreground">{text.frequency}</dt>
          <dd>{text.everyMinutes(interval_minutes)}</dd>
        </dl>
        {opened_challenges > 0 && (
          <p className="text-pretty text-muted-foreground">
            {text.opened(opened_challenges)}
          </p>
        )}
        {isCaptain && (
          <div className="flex flex-wrap gap-2">
            {canChange && (
              <ButtonLink to={editCompetitionCTFdPath(competitionId)}>
                {text.change}
              </ButtonLink>
            )}
            <RemoveCTFd
              competitionId={competitionId}
              url={url}
              onRemoved={onRemoved}
            />
          </div>
        )}
      </div>
    </TitledSection>
  )
}
