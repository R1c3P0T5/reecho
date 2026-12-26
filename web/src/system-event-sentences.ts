import type { SystemEvent } from "@/api"
import type { Text } from "@/i18n/en"

type Sentence = keyof Text["systemLog"]["sentences"]
type Meaning = { sentence: Sentence; isRefusal?: true }

const meaningOfType: Record<string, Meaning> = {
  account_created: { sentence: "accountCreated" },
  backed_up: { sentence: "backedUp" },
  logged_in: { sentence: "loggedIn" },
  login_failed: { sentence: "loginRefused", isRefusal: true },
  login_refused_disabled: {
    sentence: "disabledLoginRefused",
    isRefusal: true,
  },
  logged_out: { sentence: "loggedOut" },
  session_ended: { sentence: "sessionEnded" },
  password_changed: { sentence: "passwordChanged" },
  password_change_failed: {
    sentence: "passwordChangeRefused",
    isRefusal: true,
  },
  password_reset: { sentence: "passwordReset" },
  password_reset_by_link: { sentence: "passwordResetByLink" },
  reset_link_created: { sentence: "resetLinkCreated" },
  account_disabled: { sentence: "accountDisabled" },
  account_enabled: { sentence: "accountEnabled" },
  administrator_added: { sentence: "administratorAdded" },
  administrator_removed: { sentence: "administratorRemoved" },
  api_tokens_revoked: { sentence: "apiTokensRevoked" },
  account_change_failed: {
    sentence: "accountChangeRefused",
    isRefusal: true,
  },
  specialties_changed: { sentence: "specialtiesChanged" },
  name_changed: { sentence: "renamed" },
  name_change_failed: { sentence: "renameRefused", isRefusal: true },
  team_deleted: { sentence: "teamDeleted" },
  team_restored: { sentence: "teamRestored" },
  team_purged: { sentence: "teamPurged" },
}

function meaningOf({ type, subject }: SystemEvent): Meaning {
  if (Object.hasOwn(meaningOfType, type)) return meaningOfType[type]
  return { sentence: subject ? "unknownAbout" : "unknown" }
}

function mainSentenceOf(event: SystemEvent): Sentence {
  const { sentence } = meaningOf(event)
  if (sentence === "accountCreated" && event.invited_by) return "signedUp"
  if (sentence === "loginRefused" && !event.subject) {
    return "unknownLoginRefused"
  }
  return sentence
}

export const isRefusal = (event: SystemEvent) =>
  meaningOf(event).isRefusal === true

/** Gives what the event says, then what the names in it leave open. */
export function sentencesOf(event: SystemEvent): Sentence[] {
  const { type, actor, subject, data } = event
  const sentences = [mainSentenceOf(event)]
  if (type === "name_changed" && subject?.name !== data.to) {
    sentences.push("nowNamed")
  }
  // The sentences about a team name the actor themselves.
  if (actor && actor.id !== subject?.id && !type.startsWith("team_")) {
    sentences.push("doneBy")
  }
  return sentences
}
