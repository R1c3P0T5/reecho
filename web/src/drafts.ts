// sessionStorage throws when the browser blocks storage or it is full. The text then lasts as long as its form.

const prefix = "draft "

export function readDraft<Fields>(key: string): Partial<Fields> {
  try {
    return JSON.parse(sessionStorage.getItem(prefix + key) ?? "{}")
  } catch {
    return {}
  }
}

export function storeDraft<Fields>(key: string, fields: Partial<Fields>) {
  try {
    sessionStorage.setItem(prefix + key, JSON.stringify(fields))
  } catch {}
}

export function removeDraft(key: string) {
  try {
    sessionStorage.removeItem(prefix + key)
  } catch {}
}

export function removeDrafts() {
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith(prefix)) sessionStorage.removeItem(key)
    }
  } catch {}
}
