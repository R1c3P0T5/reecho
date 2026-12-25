import { useState } from "react"

import { changeUser, type UserChange, type UserSummary } from "@/api"
import { ActionsMenu } from "@/components/actions-menu"
import { PasswordConfirmDialog } from "@/components/password-confirm-dialog"
import { ResetLinkDialog } from "@/components/reset-link-dialog"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import type { Text } from "@/i18n/en"
import { formatList } from "@/i18n/format-list"
import { type Language, useLanguage, useText } from "@/i18n/language"

type Props = {
  user: UserSummary
  isYou: boolean
  onChanged: () => Promise<void>
}

type Question = {
  change: UserChange
  action: string
  title: string
  consequence: string
  pending: string
}

function questionsAbout(
  user: UserSummary,
  isYou: boolean,
  text: Text["users"],
  language: Language
): Question[] {
  const questions: Question[] = []
  if (user.disabled) {
    questions.push({ change: "enable", ...text.enable })
  } else if (!isYou) {
    const { consequence, onlyCaptainOf } = text.disable
    const teams = user.only_captain_of
    questions.push({
      change: "disable",
      ...text.disable,
      consequence: teams.length
        ? `${consequence} ${onlyCaptainOf(formatList(teams, language))}`
        : consequence,
    })
  }
  questions.push(
    user.is_admin
      ? { change: "remove-administrator", ...text.removeAdministrator }
      : { change: "add-administrator", ...text.addAdministrator },
    { change: "revoke-api-tokens", ...text.revokeApiTokens }
  )
  return questions
}

export function UserActions({ user, isYou, onChanged }: Props) {
  const text = useText().users
  const { language } = useLanguage()
  const [asked, setAsked] = useState<Question>()
  // The dialog keeps the question while it closes.
  const [asking, setAsking] = useState(false)
  const [makingLink, setMakingLink] = useState(false)
  return (
    <>
      <ActionsMenu itemName={user.name}>
        {!isYou && !user.disabled && (
          <DropdownMenuItem onClick={() => setMakingLink(true)}>
            {text.resetLink.action}
          </DropdownMenuItem>
        )}
        {questionsAbout(user, isYou, text, language).map((question) => (
          <DropdownMenuItem
            key={question.change}
            variant={question.change === "disable" ? "destructive" : "default"}
            onClick={() => {
              setAsked(question)
              setAsking(true)
            }}
          >
            {question.action}
          </DropdownMenuItem>
        ))}
      </ActionsMenu>
      <PasswordConfirmDialog
        title={asked?.title ?? ""}
        object={user.name}
        consequence={asked?.consequence ?? ""}
        confirmLabel={asked?.action ?? ""}
        pendingLabel={asked?.pending ?? ""}
        open={asking}
        onOpenChange={setAsking}
        onClosed={() => setAsked(undefined)}
        onConfirm={async (password) => {
          if (!asked) return
          await changeUser(user.id, asked.change, password)
          setAsking(false)
          await onChanged()
        }}
      />
      <ResetLinkDialog
        user={user}
        open={makingLink}
        onOpenChange={setMakingLink}
      />
    </>
  )
}
