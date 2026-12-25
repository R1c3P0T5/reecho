import type { SystemEvent } from "@/api"
import type { Text } from "@/i18n/en"

type Sentence = keyof Text["systemLog"]["sentences"]
type Meaning = { sentence: Sentence; isRefusal?: true }

const meaningOfType: Record<string, Meaning> = {
  account_created: { sentence: "accountCreated" },
  logged_in: { sentence: "loggedIn" },
  login_failed: { sentence: "loginRefused", isRefusal: true },
  logged_out: { sentence: "loggedOut" },
  session_ended: { sentence: "sessionEnded" },
  password_changed: { sentence: "passwordChanged" },
  password_change_failed: {
    sentence: "passwordChangeRefused",
    isRefusal: true,
  },
  password_reset: { sentence: "passwordReset" },
  name_changed: { sentence: "renamed" },
  name_change_failed: { sentence: "renameRefused", isRefusal: true },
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
  if (actor && actor.id !== subject?.id) sentences.push("doneBy")
  return sentences
}
