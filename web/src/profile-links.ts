import { webAddress } from "@/web-address"

export const maxProfileLinks = 4

/** One row of the form. `key` tells two rows apart that hold the same text. */
export type EnteredAddress = { key: number; address: string }

let lastKey = 0

export const enterAddress = (address = ""): EnteredAddress => ({
  key: ++lastKey,
  address,
})

/** An empty row is left out. */
export const readAddresses = (entered: EnteredAddress[]) =>
  entered.map(({ address }) => address.trim()).filter(Boolean)

/** Two addresses with the same key are one link to the server. */
function addressKey(address: string) {
  const url = webAddress(address.trim())
  if (!url) return null
  const path = url.pathname.replace(/\/+$/, "")
  return `${url.origin}${path}${url.search}${url.hash}`
}

/** The number of the first row, counted from 1, that holds the same link as the row at `index`. */
export function sameLinkNumber(entered: EnteredAddress[], index: number) {
  const key = addressKey(entered[index].address)
  if (key === null) return undefined
  const first = entered.findIndex(({ address }) => addressKey(address) === key)
  return first < index ? first + 1 : undefined
}
