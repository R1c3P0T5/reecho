// localStorage throws when the browser blocks storage.

export function storedChoice<T extends string>(
  key: string,
  choices: readonly T[]
) {
  try {
    const stored = localStorage.getItem(key)
    return choices.find((choice) => choice === stored)
  } catch {
    return undefined
  }
}

/** Reads choices that are stored with spaces between them. */
export function storedChoices<T extends string>(
  key: string,
  choices: readonly T[]
) {
  try {
    const stored = localStorage.getItem(key)?.split(" ")
    return stored && choices.filter((choice) => stored.includes(choice))
  } catch {
    return undefined
  }
}

export function storeChoice(key: string, choice: string) {
  try {
    localStorage.setItem(key, choice)
  } catch {
    // The choice then lasts until the page closes.
  }
}
