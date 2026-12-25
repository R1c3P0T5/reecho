import { useEffect } from "react"
import { useLocation } from "react-router"

import type { User } from "@/api"
import { OwnApiTokens } from "@/components/own-api-tokens"
import { PageHeading } from "@/components/page-heading"
import { apiTokensHeadingId } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

export function ApiTokensPage({ user }: { user: User }) {
  const text = useText()
  const { hash } = useLocation()

  // After the page heading has taken the focus.
  useEffect(() => {
    if (hash === `#${apiTokensHeadingId}`) {
      document.getElementById(apiTokensHeadingId)?.focus()
    }
  }, [hash])

  return (
    <>
      <PageHeading>{text.apiTokensPage}</PageHeading>
      <div className="page-main">
        <p className="max-w-list text-pretty text-muted-foreground">
          {text.apiTokensPurpose}
        </p>
        {user.teams.length > 0 ? (
          <OwnApiTokens user={user} />
        ) : (
          <p className="text-muted-foreground">{text.apiTokensNeedTeam}</p>
        )}
      </div>
    </>
  )
}
