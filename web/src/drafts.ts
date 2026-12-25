// sessionStorage throws when the browser blocks storage or it is full. The text then lasts as long as its form.

const prefix = "draft "

let session = 0

/** Names the login under which a form opens. */
export const currentDraftSession = () => session

/** An answer can arrive after it, and must not store what the last user entered. */
export function endDraftSession() {
  session++
}

export function readDraft<Fields>(key: string): Partial<Fields> {
  try {
    return JSON.parse(sessionStorage.getItem(prefix + key) ?? "{}")
  } catch {
    return {}
  }
}

export function storeDraft<Fields>(
  key: string,
  fields: Partial<Fields>,
  typedIn: number
) {
  if (typedIn !== session) return
  try {
    sessionStorage.setItem(prefix + key, JSON.stringify(fields))
  } catch {}
}

/** Removes the draft unless another form of the same subject has kept something else since. */
export function removeDraft<Fields>(key: string, fields: Partial<Fields>) {
  try {
    if (sessionStorage.getItem(prefix + key) === JSON.stringify(fields)) {
      sessionStorage.removeItem(prefix + key)
    }
  } catch {}
}

export function removeDrafts() {
  endDraftSession()
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith(prefix)) sessionStorage.removeItem(key)
    }
  } catch {}
}
