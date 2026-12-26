import { useState } from "react"
import { Link } from "react-router"

import { PasswordForm } from "@/components/password-form"
import { useText } from "@/i18n/language"

type Props = {
  userName: string
  /** Unset for a user who can have no client tokens. */
  apiTokenListPath?: string
  onChanged: () => void
}

export function ChangePassword({
  userName,
  apiTokenListPath,
  onChanged,
}: Props) {
  const text = useText()
  const [changed, setChanged] = useState(false)
  return (
    <section
      className="flex max-w-form flex-col gap-4"
      onInput={() => setChanged(false)}
    >
      <div>
        <h2 className="font-semibold">{text.password}</h2>
        <p className="text-muted-foreground">{text.passwordChangeEffect}</p>
        {apiTokenListPath && (
          <p className="text-pretty text-muted-foreground">
            {text.apiTokensKept}{" "}
            <Link to={apiTokenListPath} className="inline-link">
              {text.reviewApiTokens}
            </Link>
          </p>
        )}
      </div>
      <PasswordForm
        userName={userName}
        submitLabel={text.changePassword}
        onChanged={() => {
          setChanged(true)
          onChanged()
        }}
      />
      <p role="status">{changed && text.passwordChanged}</p>
    </section>
  )
}
