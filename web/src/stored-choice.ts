// localStorage throws when the browser blocks storage.

export function storeChoice(key: string, choice: string) {
  try {
    localStorage.setItem(key, choice)
  } catch {
    // The choice then lasts until the page closes.
  }
}
